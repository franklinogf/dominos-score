const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('sql');
// On-device domino detector model (assets/models/dominoes.tflite)
config.resolver.assetExts.push('tflite');

module.exports = withNativeWind(config, {
  input: './global.css',
  inlineRem: 16,
});
