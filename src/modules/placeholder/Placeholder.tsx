export default function Placeholder({ title, stage }: { title: string; stage: string }) {
  return (
    <section className="mx-auto max-w-2xl p-4 md:p-8">
      <h1 className="hud-title glow text-xl">{title}</h1>
      <div className="hud-panel mt-6 p-6 text-center">
        <p className="font-hud text-sm tracking-widest text-gold">MODUL ÎN CONSTRUCȚIE</p>
        <p className="mt-3 text-muted">
          Sistemele pentru „{title}” sunt programate pentru <span className="text-cyan">{stage}</span>. Răbdare, domnule.
        </p>
      </div>
    </section>
  )
}
