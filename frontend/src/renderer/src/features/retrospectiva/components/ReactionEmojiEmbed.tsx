/** No app Android o emoji de servidor chega como imagem pronta: a página não tem a sessão para buscá-la. */
function ReactionEmojiEmbed({ emoji }: { emoji: string }): React.JSX.Element {
  const image = window.__RETRO__?.emoji
  return image ? <img src={image} alt="" className="inline-block size-[1.2em] object-contain" /> : <>{emoji}</>
}

export default ReactionEmojiEmbed
