{{flutter_js}}
{{flutter_build_config}}

// 휴대폰 틀 안에 앱을 띄운다. 외부 주소 없이 돌아가도록 필요한 파일은 모두 함께 담는다.
_flutter.loader.load({
  config: { canvasKitBaseUrl: 'canvaskit/', canvasKitVariant: 'full' },
  onEntrypointLoaded: async (engine) => {
    const host = document.getElementById('app');
    const app = await engine.initializeEngine({ hostElement: host });
    document.getElementById('wait').remove();
    await app.runApp();
  },
});
