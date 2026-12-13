import { Config } from '@remotion/cli/config'
Config.setChromiumOpenGlRenderer('angle')          // the ground is the app's own WebGL shader
Config.setVideoImageFormat('png')
Config.setPixelFormat('yuv420p')
Config.setCodec('h264')
Config.setCrf(16)
Config.setColorSpace('bt709')
Config.setConcurrency(12)
Config.setAudioBitrate('256k')
Config.setOverwriteOutput(true)
Config.overrideWebpackConfig(c => ({ ...c, module: { ...c.module, rules: [{ resourceQuery: /raw/, type: 'asset/source' }, ...(c.module?.rules ?? []).map(r => (r && typeof r === 'object' ? { ...r, resourceQuery: { not: [/raw/] } } : r))] } }))
