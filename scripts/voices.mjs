// Offline authoring only. The game gets finished MP3s, never the API key.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { clipName, dialogue, performanceText, takes } from '../src/dialogue.ts'

const model = 's3-pro-free'
// Fish voice library references. Each role has an English and a Mandarin performer.
const cast = {
  mina: { en: '0b023c6e8e0545899f5989f7af04454b', zh: '822da156d6474fca904d3f326a5b0794' },
  ivo: { en: 'd5519a629e3240f3aa3607e12d75b4f0', zh: 'a34f82c1a3db445981c4a64bd57e1957' },
  luz: { en: '57bdc0132f1d4e658a3e0f418d4d939d', zh: 'c45cfee333d140189cdc36e36d241c5e' },
  noe: { en: 'af67fa2f7c4a416c9a1b4a716204cfdf', zh: '5aa4b2e388fd45c88108a96560e09521' },
  nia: { en: 'bef4a1b9fb8746f783a903b6c9cdc630', zh: 'f0c38c9edef74ff380b1e87fabe5944f' },
  rui: { en: '5e0c5ae003b54858a8be12ad0251b5f7', zh: '09f2e5951ea543319af82e7d2219a92c' },
  atlas: { en: '5221ebea09ab4d4a82b3030a345c65a8', zh: 'e37bc760e1184b288df76bf77024a297' },
  lirio: { en: '8099a23a0d534ab3ad939403edca0a52', zh: 'b0d7d508768d47eb93240f36ef01871d' },
  sol: { en: 'f75417620375404791a0777fcd6f4fe5', zh: 'ed5b73dc4855480bbc023fe7c2d983ca' },
  azul: { en: '14e37eff00a843ed9a9daa5ece7988da', zh: '8a87dbe43b2240d3b90a4b6c1557fb84' },
  nube: { en: '9faa4f901a944c8c9533f63c6c994ac0', zh: '81610afd328c41408f9cbfa82c593676' },
}
const dir = new URL('../assets/voices/', import.meta.url)
const args = process.argv.slice(2)
const check = args.includes('--check')
const requested = new Set(args.filter((arg) => arg !== '--check'))
const clips = ['en', 'zh'].flatMap((language) =>
  Object.keys(dialogue).flatMap((speaker) =>
    takes.map((take) => {
      const name = clipName({ speaker, take, language })
      const reference_id = cast[speaker][language]
      const body = JSON.stringify({
        // Spell out the two syllables of the Spanish shop name for English voices.
        text: performanceText({ speaker, take, language }).replace('Nube', 'Noo-bay'),
        reference_id,
        format: 'wav',
        sample_rate: 44100,
        normalize: true,
        temperature: 0.85,
        top_p: 0.85,
        prosody: { speed: 1, volume: 0 },
      })
      const stamp =
        'Miralume-' +
        createHash('sha256')
          .update(model + body)
          .digest('hex')
          .slice(0, 20)
      return { name, body, stamp, file: new URL(name + '.mp3', dir) }
    }),
  ),
)
for (const name of requested) {
  if (!clips.some((clip) => clip.name === name)) throw Error('Unknown clip ' + name)
}
async function synthesize(body) {
  const key =
    process.env.FISH_AUDIO_API_KEY ||
    parseEnv(await readFile(new URL('../.env', import.meta.url), 'utf8')).FISH_AUDIO_API_KEY
  if (!key) throw Error('Set FISH_AUDIO_API_KEY in .env or in your environment.')
  const response = await fetch('https://api.fish.audio/v1/tts', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(120000),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', model },
    body,
  })
  if (!response.ok) throw Error('Fish Audio returned HTTP ' + response.status)
  const data = Buffer.from(await response.arrayBuffer())
  if (data.toString('ascii', 0, 4) !== 'RIFF' || data.length < 44100)
    throw Error('Expected a WAV recording from Fish Audio.')
  return data
}

function master(wav, stamp) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.07'
  const filters = ['highpass=f=65', trim, 'areverse', trim, 'areverse', 'loudnorm=I=-18:TP=-2:LRA=11']
  const data = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      'pipe:0',
      '-af',
      filters.join(','),
      '-ac',
      '1',
      '-ar',
      '44100',
      '-c:a',
      'libmp3lame',
      '-q:a',
      '4',
      '-map_metadata',
      '-1',
      '-metadata',
      'comment=' + stamp,
      '-f',
      'mp3',
      'pipe:1',
    ],
    { input: wav, maxBuffer: 2 ** 22 },
  )
  if (data.length < 5000 || !data.includes(stamp)) throw Error('Failed to encode the recording.')
  return data
}

if (!check) await mkdir(dir, { recursive: true })
let changed = 0
for (const { name, body, stamp, file } of clips) {
  if (requested.size && !requested.has(name)) continue
  const cached = await readFile(file).catch((error) => {
    if (error.code !== 'ENOENT') throw error
  })
  if (cached?.includes(stamp) && (check || !requested.size)) continue
  if (check) {
    console.error('Missing or outdated voice recording for ' + name)
    process.exitCode = 1
    continue
  }
  console.log('Recording', name)
  const wav = await synthesize(body)
  await writeFile(file, master(wav, stamp))
  changed++
}
if (!process.exitCode)
  console.log(check ? 'Voice recordings match the script.' : `Updated ${changed} recordings.`)
