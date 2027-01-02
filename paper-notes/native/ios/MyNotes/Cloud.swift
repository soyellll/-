import Foundation
import UIKit

/// iCloud 자동 백업. 사용자의 iCloud에 기기마다 폴더 하나를 두고, 앱을 나갈 때 바뀐 것만 그 안에 맞춘다.
/// 올리고 내려받는 일은 아이폰이 한다. 우리 서버는 없고, 이 폴더는 이 앱과 그 사용자만 본다.
///
///     Backup/<기기>/notes.z     자료와 필기 전부를 묶어 줄인 것
///     Backup/<기기>/files/<이름>  PDF와 동영상. 한 번 올린 것은 바뀔 때만 다시 올린다
///     Backup/<기기>/info.json    언제, 어느 기기, 자료 몇 개. 마지막에 쓰므로 이것이 있으면 끝까지 된 백업이다
final class NoteCloud: @unchecked Sendable {
    private struct Info: Codable { var name: String; var at: Double; var n: Int }
    private struct Stopped: Error {}

    private let store: NoteStore
    private let queue = DispatchQueue(label: "notes.cloud", qos: .utility)
    private let fm = FileManager.default
    private let kept = UserDefaults.standard
    private let lock = NSLock()
    private var _busy = false, _stop = false, _again = false, _why = ""
    private var finder: NSMetadataQuery?

    private let vendor: String, model: String

    @MainActor init(_ store: NoteStore) {
        self.store = store
        vendor = UIDevice.current.identifierForVendor?.uuidString ?? ""
        model = UIDevice.current.model
    }

    private func locked<T>(_ f: () -> T) -> T { lock.lock(); defer { lock.unlock() }; return f() }
    private var on: Bool { kept.object(forKey: "cloud.on") as? Bool ?? true }

    /// 이 기기의 폴더 이름. 다른 기기가 이 기기의 백업을 덮어쓰지 않게, 새 기기로 옮겨 왔으면 새로 짓는다.
    private func mine() -> String {
        if let id = kept.string(forKey: "cloud.id"), vendor.isEmpty || kept.string(forKey: "cloud.vendor") == vendor { return id }
        let id = UUID().uuidString
        kept.set(id, forKey: "cloud.id"); kept.set(vendor, forKey: "cloud.vendor")
        for k in ["cloud.mark", "cloud.files"] { kept.removeObject(forKey: k) }
        return id
    }

    /// iCloud 폴더. iCloud를 껐거나, iCloud 없이 서명한 앱이면 없다. 처음에는 오래 걸릴 수 있어 늘 뒤쪽 줄에서 부른다.
    private func home() -> URL? {
        #if DEBUG // 시뮬레이터에는 iCloud가 없어서, 검사할 때는 앱 안의 보통 폴더로 대신한다
        if ProcessInfo.processInfo.environment["NOTES_CLOUD"] != nil {
            return fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("cloud-test/Backup")
        }
        #endif
        return fm.url(forUbiquityContainerIdentifier: nil)?.appendingPathComponent("Backup")
    }

    // MARK: 화면의 물음에 답하기

    func answer(_ m: [String: Any], _ reply: @escaping (Any?, String?) -> Void) {
        func back(_ v: Any) { DispatchQueue.main.async { reply(v, nil) } }
        let act = m["act"] as? String ?? "", id = m["id"] as? String ?? "", key = m["key"] as? String ?? ""
        switch act {
        case "on":
            kept.set(m["on"] as? Bool ?? true, forKey: "cloud.on")
            if on { save(); return back(["on": true, "busy": true]) }
            pause()
            queue.async { [self] in back(state()) }
        case "save":
            save(force: true)
            back(["on": on, "busy": true])
        case "state":
            look()
            // 백업하는 동안에는 줄이 막혀 있으므로, 하고 있다는 것만 바로 답한다
            if locked({ _busy }) { return back(["on": on, "busy": true]) }
            queue.async { [self] in back(state()) }
        case "drop":
            queue.async { [self] in
                if let dir = folder(id) { try? coordinate(dir, .forDeleting) { try fm.removeItem(at: $0) } }
                if id == mine() { kept.removeObject(forKey: "cloud.mark"); kept.removeObject(forKey: "cloud.files") }
                back(state())
            }
        case "open":
            queue.async { [self] in
                guard let file = folder(id)?.appendingPathComponent("notes.z"), there(file) else { return back(["none": true]) }
                guard ready(file) else { return back(["wait": true]) }
                do {
                    let data = try (read(file) as NSData).decompressed(using: .zlib) as Data
                    back(["data": String(decoding: data, as: UTF8.self)])
                } catch { DispatchQueue.main.async { reply(nil, error.localizedDescription) } }
            }
        case "file":
            queue.async { [self] in
                let name = NoteStore.safe(key)
                if fm.fileExists(atPath: store.file("blobs", key).path) { return back(["ok": true]) }
                guard let file = folder(id)?.appendingPathComponent("files/" + name), there(file) else { return back(["none": true]) }
                guard ready(file) else { return back(["wait": true]) }
                store.run({ done, error in reply(done, error) }) { s in
                    try self.coordinate(file, nil) { try s.adopt($0, "blobs", key) }
                    return ["ok": true]
                }
            }
        default: reply(nil, "unknown act")
        }
    }

    private func folder(_ id: String) -> URL? {
        guard UUID(uuidString: id) != nil else { return nil }
        return home()?.appendingPathComponent(id)
    }

    private func state() -> [String: Any] {
        guard let home = home() else {
            #if DEBUG // 무료 계정으로 ▶를 눌러 설치한 앱에는 iCloud가 없다. 되지 않는 단추를 보이지 않는다
            return ["none": true]
            #else
            return ["on": on, "why": "account"]
            #endif
        }
        var list: [[String: Any]] = [], more = false
        let me = mine()
        for dir in (try? fm.contentsOfDirectory(at: home, includingPropertiesForKeys: nil)) ?? [] where UUID(uuidString: dir.lastPathComponent) != nil {
            let file = dir.appendingPathComponent("info.json")
            guard there(file) else { continue }
            guard ready(file) else { more = true; continue }
            guard let data = try? read(file), let i = try? JSONDecoder().decode(Info.self, from: data) else { continue }
            list.append(["id": dir.lastPathComponent, "name": i.name, "at": i.at, "n": i.n, "own": dir.lastPathComponent == me])
        }
        list.sort { ($0["at"] as? Double ?? 0) > ($1["at"] as? Double ?? 0) }
        var out: [String: Any] = ["on": on, "list": list, "more": more, "why": locked { _why }]
        if let own = list.first(where: { $0["own"] as? Bool == true }) {
            out["at"] = own["at"]
            out["up"] = sent(home.appendingPathComponent(me))
        }
        return out
    }

    /// 아이폰이 iCloud로 다 올렸는지. 자리가 모자라면 'full'
    private func sent(_ dir: URL) -> String {
        let keys: Set<URLResourceKey> = [.isUbiquitousItemKey, .ubiquitousItemIsUploadedKey, .ubiquitousItemUploadingErrorKey]
        var files = (try? fm.contentsOfDirectory(at: dir.appendingPathComponent("files"), includingPropertiesForKeys: Array(keys))) ?? []
        files += ["notes.z", "info.json"].map(dir.appendingPathComponent)
        var wait = false
        for f in files {
            guard let v = try? f.resourceValues(forKeys: keys), v.isUbiquitousItem == true else { continue }
            if let e = v.ubiquitousItemUploadingError, e.code == NSUbiquitousFileNotUploadedDueToQuotaError { return "full" }
            if v.ubiquitousItemIsUploaded == false { wait = true }
        }
        return wait ? "wait" : "done"
    }

    /// 새 기기에서는 iCloud에 무엇이 있는지 물어봐야 목록이 내려온다.
    private func look() {
        guard finder == nil else { return }
        let q = NSMetadataQuery()
        q.searchScopes = [NSMetadataQueryUbiquitousDataScope]
        q.predicate = NSPredicate(format: "%K == %@", NSMetadataItemFSNameKey, "info.json")
        q.start()
        finder = q
    }

    // MARK: 백업하기

    /// 바뀐 것이 있을 때만 한다. 도중에 멈추면 다음에 이어서 한다.
    func save(force: Bool = false, _ done: @escaping () -> Void = {}) {
        guard on || force else { return done() }
        // 이미 하고 있으면, 그사이 바뀐 것까지 이어서 하게 하고 끝날 때까지 기다린다
        guard locked({ let go = !_busy; if go { _busy = true } else { _again = true }; _stop = false; return go }) else { return queue.async { DispatchQueue.main.async(execute: done) } }
        queue.async { [self] in
            var why = ""
            var more = true
            while more {
                do { try copy(force) } catch is Stopped {} catch { why = error.localizedDescription }
                locked { more = _again && !_stop && why.isEmpty; _again = false; if !more { _busy = false; _why = why } }
            }
            DispatchQueue.main.async(execute: done)
        }
    }

    /// 아이폰이 그만하라고 할 때. 파일 하나를 마저 쓰고 멈춘다.
    func pause() { locked { _stop = true } }
    private func check() throws { if locked({ _stop }) { throw Stopped() } }

    private func copy(_ force: Bool) throws {
        guard let home = home() else { return }
        let me = mine(), dir = home.appendingPathComponent(me), files = dir.appendingPathComponent("files"), info = dir.appendingPathComponent("info.json")
        let mark = store.now { $0.mark() }
        if !force, mark == kept.string(forKey: "cloud.mark"), there(info) { return }

        try fm.createDirectory(at: files, withIntermediateDirectories: true)
        let local = store.now { $0.sizes("blobs") }
        var past = kept.dictionary(forKey: "cloud.files") as? [String: String] ?? [:]
        for (name, size) in local.sorted(by: { $0.key < $1.key }) where past[name] != size || !there(files.appendingPathComponent(name)) {
            try check()
            let from = store.path("blobs", name)
            guard fm.fileExists(atPath: from.path) else { continue } // 그새 지웠다
            try put(files.appendingPathComponent(name)) { try self.fm.copyItem(at: from, to: $0) }
            past[name] = size
            kept.set(past, forKey: "cloud.files")
        }

        try check()
        let (data, n) = try store.now { try $0.bundle() }
        guard n > 0 else { return } // 빈 앱이 전에 해 둔 백업을 지우지 않게
        let small = try (data as NSData).compressed(using: .zlib) as Data
        try put(dir.appendingPathComponent("notes.z")) { try small.write(to: $0) }
        let head = Info(name: model, at: (Date().timeIntervalSince1970 * 1000).rounded(), n: n)
        try put(info) { try JSONEncoder().encode(head).write(to: $0) }

        // 지운 자료의 파일은 새 묶음을 다 쓴 뒤에 뺀다
        for f in (try? fm.contentsOfDirectory(at: files, includingPropertiesForKeys: nil)) ?? [] {
            let name = Self.real(f.lastPathComponent)
            guard local[name] == nil else { continue }
            try? coordinate(files.appendingPathComponent(name), .forDeleting) { try self.fm.removeItem(at: $0) }
            past[name] = nil
        }
        kept.set(past, forKey: "cloud.files")
        kept.set(mark, forKey: "cloud.mark")
    }

    // MARK: iCloud 폴더의 파일 다루기

    /// 아직 내려받지 않은 파일은 '.이름.icloud'로 보이는 때가 있다.
    private static func real(_ name: String) -> String { name.hasPrefix(".") && name.hasSuffix(".icloud") ? String(name.dropFirst().dropLast(7)) : name }
    private func stub(_ f: URL) -> URL { f.deletingLastPathComponent().appendingPathComponent("." + f.lastPathComponent + ".icloud") }
    private func there(_ f: URL) -> Bool { fm.fileExists(atPath: f.path) || fm.fileExists(atPath: stub(f).path) }

    /// 기기에 내려와 있는지 보고, 아니면 내려받기를 시작한다.
    private func ready(_ f: URL) -> Bool {
        if fm.fileExists(atPath: f.path) {
            let v = try? f.resourceValues(forKeys: [.isUbiquitousItemKey, .ubiquitousItemDownloadingStatusKey])
            if v?.isUbiquitousItem != true || v?.ubiquitousItemDownloadingStatus == .current { return true }
        }
        try? fm.startDownloadingUbiquitousItem(at: f)
        return false
    }

    private func read(_ f: URL) throws -> Data {
        var data = Data()
        try coordinate(f, nil) { data = try Data(contentsOf: $0) }
        return data
    }

    /// 다 쓴 임시 파일을 한 번에 제자리로 옮겨, 쓰다 만 파일이 올라가지 않게 한다.
    private func put(_ to: URL, _ write: (URL) throws -> Void) throws {
        let temp = fm.temporaryDirectory.appendingPathComponent("cloud-" + UUID().uuidString)
        defer { try? fm.removeItem(at: temp) }
        try write(temp)
        try coordinate(to, .forReplacing) { at in
            if self.fm.fileExists(atPath: at.path) { _ = try self.fm.replaceItemAt(at, withItemAt: temp) } else { try self.fm.moveItem(at: temp, to: at) }
        }
    }

    /// iCloud가 같은 파일을 만지는 동안 기다린다. how가 없으면 읽기.
    private func coordinate(_ f: URL, _ how: NSFileCoordinator.WritingOptions?, _ work: (URL) throws -> Void) throws {
        var outer: NSError?, inner: Error?
        let c = NSFileCoordinator()
        let run: (URL) -> Void = { do { try work($0) } catch { inner = error } }
        if let how { c.coordinate(writingItemAt: f, options: how, error: &outer, byAccessor: run) } else { c.coordinate(readingItemAt: f, options: [], error: &outer, byAccessor: run) }
        if let e = outer ?? inner { throw e }
    }
}

/// 백업이 저장소에서 읽는 것
extension NoteStore {
    /// 바뀐 것이 있는지 알아보는 표. 파일의 수, 크기, 고친 때로 만든다.
    func mark() -> String {
        ["items", "ann", "blobs"].map { box in
            var n = 0, size = 0, last = 0.0
            for f in files(box) {
                let v = try? f.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey])
                n += 1; size += v?.fileSize ?? 0; last = max(last, v?.contentModificationDate?.timeIntervalSince1970 ?? 0)
            }
            return "\(n)-\(size)-\(last)"
        }.joined(separator: "/")
    }

    func sizes(_ box: String) -> [String: String] {
        var out: [String: String] = [:]
        for f in files(box) {
            let v = try? f.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey])
            out[f.lastPathComponent] = "\(v?.fileSize ?? 0)-\(v?.contentModificationDate?.timeIntervalSince1970 ?? 0)"
        }
        return out
    }

    /// 자료와 필기 전부를 한 덩어리로. n은 사람이 만든 자료의 수(지운 것과 설정은 뺀다)
    func bundle() throws -> (Data, Int) {
        let items = try list("items", ""), ann = try list("ann", "")
        let own: Set<String> = ["word", "cat", "settings", "grp", "conti", "song"]
        let n = items.values.filter { text in
            guard let i = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any] else { return false }
            return i["del"] == nil && !own.contains(i["kind"] as? String ?? "")
        }.count
        return (try JSONSerialization.data(withJSONObject: ["items": items, "ann": ann]), n)
    }
}
