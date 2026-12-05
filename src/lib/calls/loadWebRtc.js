export async function loadWebRtcModule() {
  try {
    const moduleName = 'react-native-webrtc';
    const loaded = require(moduleName);
    if (!loaded || !loaded.RTCPeerConnection || !loaded.mediaDevices) return null;
    return loaded;
  } catch {
    return null;
  }
}
