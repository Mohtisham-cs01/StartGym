const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Fix expo-sqlite web wasm issue - exclude wasm files from bundling
config.resolver.assetExts.push('wasm');

// Exclude web-incompatible modules
config.resolver.resolverMainFields = ['react-native', 'browser', 'main'];

module.exports = withNativeWind(config, { input: './global.css' });
