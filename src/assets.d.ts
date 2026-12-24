declare module '*.webp' {
  const url: string
  export default url
}
declare module '*.glsl' {
  const source: string
  export default source
}
declare module '*.mp3' {
  const bytes: Uint8Array<ArrayBuffer> | string
  export default bytes
}
declare module '*.wasm' {
  const bytes: Uint8Array<ArrayBuffer> | string
  export default bytes
}
