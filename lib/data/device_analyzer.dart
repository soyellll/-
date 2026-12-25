import 'dart:io';
import 'dart:math';
import 'dart:ui' show ImageDescriptor, ImmutableBuffer;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:google_mlkit_face_detection/google_mlkit_face_detection.dart';
import 'package:google_mlkit_image_labeling/google_mlkit_image_labeling.dart';
import 'package:google_mlkit_text_recognition/google_mlkit_text_recognition.dart';
import 'package:path_provider/path_provider.dart';

import '../core/classifier.dart';
import '../core/metrics.dart';
import '../core/models.dart';
import 'gallery.dart';

/// 휴대폰 안의 ML Kit(라벨·얼굴)과 글자 인식으로 사진을 읽는다.
class DeviceAnalyzer implements Analyzer {
  DeviceAnalyzer(this._gallery);

  final Gallery _gallery;
  final _labeler = ImageLabeler(options: ImageLabelerOptions(confidenceThreshold: 0.5));
  // 얼굴 사진은 삭제 후보에서 빼야 하므로 속도보다 놓치지 않는 쪽을 고른다.
  final _faces = FaceDetector(
    options: FaceDetectorOptions(minFaceSize: 0.05, performanceMode: FaceDetectorMode.accurate),
  );
  late final _koreanText = TextRecognizer(script: TextRecognitionScript.korean);

  /// ML Kit의 iOS판은 한글을 읽지 못해 Apple Vision을 쓴다(AppDelegate.swift).
  static const _vision = MethodChannel('photo_tidy/vision');

  var _serial = 0;
  late final Future<Directory> _temp = getTemporaryDirectory();

  @override
  Future<Signals> read(PhotoItem item) async {
    final small = await _gallery.thumbnail(item.id, 640);
    if (small == null) return const Signals();

    final metrics = compute(computeMetrics, small);
    final (labels, faces, area) = await _withFile(small, (input) async {
      final found = await (_labeler.processImage(input), _faces.processImage(input)).wait;
      final buffer = await ImmutableBuffer.fromUint8List(small);
      final info = await ImageDescriptor.encoded(buffer);
      final size = info.width * info.height;
      info.dispose();
      buffer.dispose();
      return (found.$1, found.$2, size);
    });

    var signals = Signals(
      labels: {for (final l in labels) l.label: l.confidence},
      faceCount: faces.length,
      largestFace: faces.fold(
        0.0,
        (best, f) => max(best, f.boundingBox.width * f.boundingBox.height / area),
      ),
      metrics: await metrics,
    );
    if (needsText(item, signals)) {
      signals = Signals(
        labels: signals.labels,
        faceCount: signals.faceCount,
        largestFace: signals.largestFace,
        metrics: signals.metrics,
        text: await _readText(item.id),
      );
    }
    return signals;
  }

  Future<String> _readText(String id) async {
    final large = await _gallery.thumbnail(id, 1600);
    if (large == null) return '';
    if (Platform.isIOS) {
      return await _vision.invokeMethod<String>('recognizeText', large) ?? '';
    }
    return _withFile(large, (input) async => (await _koreanText.processImage(input)).text);
  }

  /// ML Kit은 파일 경로로 받는다. 임시 파일은 쓰고 바로 지운다.
  Future<T> _withFile<T>(Uint8List bytes, Future<T> Function(InputImage) body) async {
    final file = File('${(await _temp).path}/scan_${_serial++}.jpg');
    try {
      await file.writeAsBytes(bytes);
      return await body(InputImage.fromFile(file));
    } finally {
      if (await file.exists()) await file.delete();
    }
  }

  @override
  Future<void> close() async {
    await _labeler.close();
    await _faces.close();
    if (Platform.isAndroid) await _koreanText.close();
  }
}
