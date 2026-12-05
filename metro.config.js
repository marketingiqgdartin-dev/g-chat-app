const { getDefaultConfig } = require('expo/metro-config');
const fs = require('fs');
const path = require('path');

const config = getDefaultConfig(__dirname);
const stub = path.resolve(__dirname, 'src/lib/calls/webrtcStub.ts');
const realPackage = path.resolve(__dirname, 'node_modules/react-native-webrtc/package.json');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'react-native-webrtc') {
    const useNative = process.env.EXPO_PUBLIC_WEBRTC === '1' && platform !== 'web' && fs.existsSync(realPackage);
    if (!useNative) {
      return { type: 'sourceFile', filePath: stub };
    }
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
