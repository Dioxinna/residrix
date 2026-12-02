import { Eyebrow, GlassButton, GlassCard } from '@/components/ui/glass'
import { BrowserMockup, PhoneMockup } from '@/components/ui/mockups'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { TIERS, TIER_ORDER } from '@/lib/stripe'
import { FREE_UNITS, breakEvenUnits, formatPrice, priceBreakdown } from '@/lib/billing/price'
import { formatCents } from '@/lib/rentals'
import {
  Building2,
  FileText,
  Hash,
  KeyRound,
  Mic,
  MessageCircle,
  Megaphone,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles, type LucideIcon,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

export const metadata = {
  title: 'Residrix — Las incidencias de tus comunidades entran por WhatsApp',
  description:
    'El vecino escribe por WhatsApp como siempre y en tu panel aparece una incidencia clasificada, con número y foto. Software para administradores de fincas. Gratis hasta 25 unidades.',
}

export default function LandingPage() {
  return (
    <div className="min-h-screen text-ink">
      <Nav />
      <Hero />
      <Intake />
      <MobileShowcase />
      <Features />
      <Pricing />
      <Faq />
      <CTA />
      <Footer />
    </div>
  )
}

function Nav() {
  return (
    <nav className="sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 pt-4">
        <div className="glass rounded-full px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <Image src="/brand/icon.png" alt="Residrix" width={32} height={32} priority className="w-8 h-8 object-contain" />
              {/* A 375 px el conmutador de tema se montaba encima de la
                  palabra: en el móvil basta con el icono. */}
              <span className="hidden sm:inline text-ink font-semibold tracking-tight text-lg">Residrix</span>
            </Link>
            <ThemeToggle />
          </div>
          <div className="flex items-center gap-1.5">
            <Link href="#pricing" className="hidden sm:block text-sm text-ink-soft hover:text-ink px-3 py-2 rounded-full transition-colors">
              Precios
            </Link>
            <Link href="/login" className="text-sm text-ink-soft hover:text-ink px-4 py-2 rounded-full transition-colors">
              Iniciar sesión
            </Link>
            <Link
              href="/signup"
              className="text-sm bg-brand hover:-translate-y-0.5 text-white px-4 py-2 rounded-full font-medium depth lift hover:glow-brand"
            >
              Empezar gratis
            </Link>
          </div>
        </div>
      </div>
    </nav>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden px-6 pt-20 pb-0">
      {/* Floating product fragments — desktop only, decorative */}
      <FloatingFragments />

      <div className="relative max-w-4xl mx-auto text-center">
        <div className="rise" style={{ animationDelay: '0ms' }}>
          <Eyebrow className="mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-soft animate-pulse" />
            Software para administradores de fincas
          </Eyebrow>
        </div>
        <h1 className="rise font-display text-[clamp(2.75rem,8vw,5.5rem)] font-bold tracking-[-0.04em] leading-[0.98] mb-7" style={{ animationDelay: '80ms' }}>
          <span className="text-ink">Tus vecinos no van</span>
          <br />
          <span className="text-gradient">a instalar una app</span>
        </h1>
        <p className="rise text-lg text-ink-soft max-w-xl mx-auto mb-10 leading-relaxed" style={{ animationDelay: '160ms' }}>
          Por eso Residrix entra por WhatsApp. El vecino escribe al número del despacho
          como escribe a cualquiera, y en tu panel aparece una incidencia con número,
          categoría y urgencia. Él recibe el número de su aviso en el mismo chat.
        </p>
        <div className="rise flex items-center justify-center gap-3 flex-wrap" style={{ animationDelay: '240ms' }}>
          <GlassButton href="/signup">Empezar gratis →</GlassButton>
          <GlassButton href="#pricing" variant="ghost">Ver precios</GlassButton>
        </div>
        <p className="rise text-xs text-ink-faint mt-5" style={{ animationDelay: '320ms' }}>
          Sin tarjeta. Gratis hasta {FREE_UNITS} unidades.
        </p>
      </div>

      {/* Perspective product peek bleeding into the page */}
      <div className="relative max-w-5xl mx-auto mt-16 px-4" style={{ perspective: '2000px' }}>
        <div
          className="rise origin-top"
          style={{ animationDelay: '420ms', transform: 'rotateX(32deg) scale(0.96)' }}
        >
          <BrowserMockup />
        </div>
        {/* Fade mask so it dissolves into the section below */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-48"
          style={{ background: 'linear-gradient(to bottom, transparent, var(--canvas))' }}
          aria-hidden
        />
      </div>
    </section>
  )
}

function FloatingFragments() {
  return (
    <div className="hidden lg:block absolute inset-0 max-w-[1400px] mx-auto pointer-events-none" aria-hidden>
      {/* Mensaje de WhatsApp tal cual llega — arriba a la izquierda */}
      <div className="absolute top-[14%] left-[6%] rotate-[-4deg]">
        <div className="float w-52 glass rounded-2xl p-3.5 depth">
          <div className="flex items-center gap-2 mb-2">
            <MessageCircle size={13} className="text-emerald-500" />
            <span className="text-[10px] uppercase tracking-wide font-bold text-ink-faint">Juana, 2ºC</span>
          </div>
          <p className="text-xs text-ink leading-snug">
            &ldquo;buenas, se ha roto la valvula del agua del portal&rdquo;
          </p>
        </div>
      </div>

      {/* Lo que el vecino recibe de vuelta — arriba a la derecha */}
      <div className="absolute top-[10%] right-[9%] rotate-[5deg]">
        <div className="float-delay glass rounded-2xl px-4 py-3 depth">
          <p className="text-[10px] uppercase tracking-wide text-ink-faint">Registrada como</p>
          <p className="font-display text-2xl font-bold text-brand">#1041</p>
        </div>
      </div>

      {/* La incidencia ya clasificada — en medio a la derecha */}
      <div className="absolute top-[40%] right-[4%] rotate-3">
        <div className="float-slow w-52 glass rounded-2xl p-3.5 depth">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase tracking-wide font-bold text-brand-soft bg-brand/10 px-1.5 py-0.5 rounded">Fontanería</span>
            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-300">Alta</span>
          </div>
          <p className="text-xs font-medium text-ink">Válvula de agua del portal</p>
          <p className="text-[10px] text-ink-faint mt-0.5">Clasificada por IA · Mar Azul</p>
        </div>
      </div>

      {/* El triaje, que es lo que nadie espera — en medio a la izquierda */}
      <div className="absolute top-[46%] left-[3%] -rotate-2">
        <div className="float w-48 glass rounded-2xl p-3 depth">
          <div className="flex items-center gap-2 mb-1.5">
            <Sparkles size={13} className="text-brand" />
            <span className="text-[10px] uppercase tracking-wide font-bold text-brand-soft">Descartado</span>
          </div>
          <p className="text-[11px] text-ink-soft leading-snug">
            &ldquo;muchas gracias!&rdquo; — no abre expediente
          </p>
        </div>
      </div>
    </div>
  )
}

function Intake() {
  const pasos = [
    {
      n: '01',
      title: 'El vecino escribe',
      body: 'Al número del despacho, por WhatsApp o por correo. Texto, foto o nota de voz. No se descarga nada ni se registra en ningún sitio.',
    },
    {
      n: '02',
      title: 'Se decide si es una incidencia',
      body: 'Un «gracias» o una felicitación de Navidad no abre expediente: queda marcado en la bandeja con el motivo. Lo que sí es un aviso, sigue.',
    },
    {
      n: '03',
      title: 'Entra clasificada y con número',
      body: 'Categoría, urgencia y las fotos ya adjuntas. Si el vecino vuelve a escribir sobre lo mismo, se añade al hilo en vez de duplicarlo.',
    },
    {
      n: '04',
      title: 'El vecino sabe en qué va',
      body: 'Recibe la referencia en el mismo chat y tus avisos de novedad por ahí. Deja de llamar para preguntar si se ha hecho algo.',
    },
  ]
  return (
    <section className="py-20">
      <div className="max-w-6xl mx-auto px-6">
        <div className="max-w-2xl mx-auto text-center mb-14">
          <Eyebrow className="mb-5">
            <MessageCircle size={13} /> Captura por WhatsApp y correo
          </Eyebrow>
          <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight mb-4">
            El canal que ya usan, con la bandeja que te falta
          </h2>
          <p className="text-ink-soft leading-relaxed">
            El grupo de WhatsApp de la comunidad no va a desaparecer, y el teléfono del
            despacho tampoco. Lo que no tienen es orden: cuatro avisos de la misma gotera,
            uno sin leer y ninguno con un número al que referirse. Residrix se pone ahí.
          </p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {pasos.map((s) => (
            <GlassCard key={s.n} lift className="p-7">
              <div className="font-display text-4xl font-bold text-brand-soft/40 mb-4">
                {s.n}
              </div>
              <h3 className="text-ink font-semibold mb-2 text-lg">{s.title}</h3>
              <p className="text-ink-soft text-sm leading-relaxed">{s.body}</p>
            </GlassCard>
          ))}
        </div>
      </div>
    </section>
  )
}

function MobileShowcase() {
  return (
    <section className="py-20">
      <div className="max-w-6xl mx-auto px-6 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <Eyebrow className="mb-5">
            <Smartphone size={13} /> App para vecinos
          </Eyebrow>
          <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight mb-4">
            Y para quien sí quiera app, está
          </h2>
          <p className="text-ink-soft leading-relaxed mb-6">
            En toda comunidad hay tres o cuatro vecinos que prefieren una app, y suelen ser
            los del consejo. Para ellos hay una, en iOS y Android, donde ven el historial
            completo, las actas y el estado de cada incidencia. Para el resto, WhatsApp
            sigue bastando.
          </p>
          <ul className="space-y-3">
            {[
              'Historial de sus incidencias, con fotos y respuestas',
              'Notificaciones push de cada novedad',
              'Actas y documentos siempre a mano',
              'Nadie queda fuera por no instalarla',
            ].map((t) => (
              <li key={t} className="flex items-center gap-3 text-sm text-ink">
                <span className="w-5 h-5 rounded-full bg-brand/15 text-brand flex items-center justify-center text-[11px] shrink-0">✓</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex justify-center">
          <PhoneMockup />
        </div>
      </div>
    </section>
  )
}

function Features() {
  const features: { icon: LucideIcon; title: string; body: string }[] = [
    {
      icon: Hash,
      title: 'Cada aviso, un número',
      body: 'Referencia correlativa que el vecino recibe al instante y tú puedes leer por teléfono. Se acabó el «lo de la gotera, ¿cuál de las dos?».',
    },
    {
      icon: Mic,
      title: 'Notas de voz transcritas',
      body: 'El vecino que no escribe manda un audio. Llega transcrito y clasificado como cualquier otro aviso, sin que nadie lo escuche dos veces.',
    },
    {
      icon: QrCode,
      title: 'Código y QR por comunidad',
      body: 'Un cartel en el portal con el QR y el vecino queda vinculado a su finca en el primer mensaje. Sin altas ni formularios.',
    },
    {
      icon: Megaphone,
      title: 'Comunicados que llegan',
      body: 'Un aviso a toda la comunidad sale por push, correo y WhatsApp, según cómo prefiera recibirlo cada vecino. Con foto si hace falta.',
    },
    {
      icon: Building2,
      title: 'Alquileres aparte',
      body: 'Los pisos que gestionas en alquiler no son una comunidad: tienen propietario, contrato e inquilino, y sus incidencias no se mezclan con las del edificio.',
    },
    {
      icon: FileText,
      title: 'Documentación compartida',
      body: 'Actas, presupuestos y normativa en un sitio. Tú decides qué ve el vecino y qué se queda en el despacho.',
    },
  ]
  return (
    <section className="max-w-6xl mx-auto px-6 py-24">
      <h2 className="font-display text-3xl md:text-4xl font-bold text-center mb-3 tracking-tight">
        Lo que de verdad te quita de encima
      </h2>
      <p className="text-ink-soft text-center mb-14 max-w-2xl mx-auto">
        No es un programa de contabilidad más. Es la parte del trabajo que se te come la
        mañana: atender, clasificar, responder y acordarte de a quién le dijiste qué.
      </p>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {features.map((f) => {
          const Icon = f.icon
          return (
            <GlassCard key={f.title} lift className="p-6 group">
              <div className="w-12 h-12 rounded-2xl glass-strong flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <Icon size={20} className="text-brand" strokeWidth={1.75} />
              </div>
              <h3 className="text-ink font-semibold mb-2">{f.title}</h3>
              <p className="text-ink-soft text-sm leading-relaxed">{f.body}</p>
            </GlassCard>
          )
        })}
      </div>
    </section>
  )
}

/**
 * Los importes de los ejemplos se calculan con las mismas funciones que
 * facturan, para que la home no pueda prometer un precio que el checkout no
 * cobre.
 */
function Pricing() {
  const tiers = TIER_ORDER.map((k) => TIERS[k])
  const ejemplos = [
    { que: '3 comunidades de 12 viviendas', units: 36 },
    { que: '20 comunidades de 30 viviendas', units: 600 },
    { que: '60 comunidades de 40 viviendas', units: 2400 },
  ].map((e) => ({
    ...e,
    precio: priceBreakdown({ tier: 'pro', units: e.units }).totalCents,
  }))

  return (
    <section id="pricing" className="py-24 scroll-mt-24">
      <div className="max-w-6xl mx-auto px-6">
        <h2 className="font-display text-3xl md:text-4xl font-bold text-center mb-3 tracking-tight">
          Cobramos como cobras tú
        </h2>
        <p className="text-ink-soft text-center mb-2 max-w-2xl mx-auto">
          Tú facturas a la comunidad por vivienda; nosotros te facturamos por vivienda. Así
          Residrix cuesta lo mismo en proporción tanto si llevas una finca de ocho como una
          de ciento veinte.
        </p>
        <p className="text-ink-faint text-sm text-center mb-14">
          Las primeras {FREE_UNITS} unidades son gratis · Sin permanencia · IVA aparte ·
          Garajes y trasteros no cuentan
        </p>

        <div className="grid md:grid-cols-3 gap-5 max-w-4xl mx-auto items-start mb-14">
          {tiers.map((tier) => {
            const isPro = tier.key === 'pro'
            return (
              <GlassCard
                key={tier.key}
                strong={isPro}
                glow={isPro}
                lift
                className={`relative p-7 flex flex-col ${isPro ? 'md:-translate-y-3 md:scale-[1.03]' : ''}`}
              >
                {isPro && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full depth">
                    Recomendado
                  </span>
                )}
                <h3 className="text-ink text-lg font-semibold mb-1">{tier.name}</h3>
                <p className="text-ink-faint text-xs mb-5">{tier.tagline}</p>
                <div className="mb-1 flex items-baseline gap-1">
                  <span className="font-display text-4xl font-bold text-ink">
                    {formatCents(tier.pricePerUnitCents)}
                  </span>
                  <span className="text-sm text-ink-faint">/unidad/mes</span>
                </div>
                <p className="text-xs text-ink-faint mb-6">
                  Mínimo {formatPrice(tier.minMonthlyCents)}/mes, hasta las{' '}
                  {breakEvenUnits(tier.key) + FREE_UNITS} unidades
                </p>
                <ul className="space-y-2.5 mb-7 text-sm text-ink-soft flex-1">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <span className="mt-0.5 w-4 h-4 rounded-full bg-brand/20 text-brand-soft flex items-center justify-center text-[10px] shrink-0">✓</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/signup"
                  className={`w-full text-center text-sm font-medium px-4 py-2.5 rounded-full lift hover:-translate-y-0.5 ${isPro
                      ? 'bg-brand text-white depth hover:glow-brand'
                      : 'glass text-ink hover:glass-strong'
                    }`}
                >
                  Empezar
                </Link>
              </GlassCard>
            )
          })}
        </div>

        <GlassCard className="max-w-3xl mx-auto p-7">
          <h3 className="text-ink font-semibold mb-1">Qué pagarías en el plan Pro</h3>
          <p className="text-ink-faint text-xs mb-5">
            Y, al lado, lo que ese mismo despacho factura a sus comunidades a 6 € por
            vivienda al mes.
          </p>
          <ul className="divide-y divide-(--glass-border)">
            {ejemplos.map((e) => (
              <li key={e.que} className="flex items-baseline justify-between gap-4 py-3">
                <span className="text-sm text-ink-soft">{e.que}</span>
                <span className="text-sm tabular-nums shrink-0">
                  <span className="text-ink font-semibold">{formatPrice(e.precio)}</span>
                  <span className="text-ink-faint">
                    {' '}
                    de {formatPrice(e.units * 600)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-ink-soft text-sm mt-5">
            Treinta y cinco céntimos por vivienda al mes, de los seis euros que le facturas
            tú. Y los pisos que lleves en alquiler van aparte, a 2 € por piso y mes.
          </p>
        </GlassCard>
      </div>
    </section>
  )
}

function Faq() {
  const preguntas = [
    {
      icon: KeyRound,
      q: '¿Tengo que dejar mi programa de siempre?',
      a: 'No. Residrix no hace contabilidad ni remesas: se encarga de la relación con el vecino. Convive con lo que ya uses para las cuentas, y no hay que migrar nada para empezar.',
    },
    {
      icon: QrCode,
      q: '¿Cómo sabéis de qué comunidad es quien escribe?',
      a: 'Por el teléfono, si ya lo tienes dado de alta. Si no lo reconocemos, el vecino manda el código de seis caracteres de su comunidad —el del cartel del portal, o su QR— y queda vinculado para siempre.',
    },
    {
      icon: MessageCircle,
      q: '¿Y si escriben tres vecinos de tres comunidades distintas al mismo número?',
      a: 'Cada mensaje va a la comunidad de su remitente, y lo que no se puede atribuir queda en una bandeja aparte que solo ve tu despacho. Un número vale para todas tus fincas.',
    },
    {
      icon: Sparkles,
      q: '¿Y si la IA se equivoca?',
      a: 'Nada se descarta solo: lo que no parece una incidencia se queda en la bandeja marcado con el motivo, para que lo mires. Y cuando duda entre un aviso nuevo y uno abierto, se lo pregunta al vecino con dos botones en vez de decidirlo por su cuenta.',
    },
    {
      icon: ShieldCheck,
      q: '¿Dónde están los datos?',
      a: 'En servidores de la Unión Europea, en Fráncfort. Cada comunidad está aislada de las demás en la propia base de datos, no solo en la pantalla: un vecino no puede ver lo de otra finca aunque lo intente.',
    },
  ]
  return (
    <section className="max-w-3xl mx-auto px-6 py-24">
      <h2 className="font-display text-3xl md:text-4xl font-bold text-center mb-14 tracking-tight">
        Lo que nos preguntan antes de firmar
      </h2>
      <div className="space-y-4">
        {preguntas.map(({ icon: Icon, q, a }) => (
          <GlassCard key={q} className="p-6 flex gap-4">
            <div className="w-10 h-10 rounded-xl glass-strong flex items-center justify-center shrink-0">
              <Icon size={17} className="text-brand" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-ink font-semibold mb-1.5">{q}</h3>
              <p className="text-ink-soft text-sm leading-relaxed">{a}</p>
            </div>
          </GlassCard>
        ))}
      </div>
    </section>
  )
}

function CTA() {
  return (
    <section className="max-w-4xl mx-auto px-6 py-24">
      <GlassCard strong glow className="px-8 py-16 text-center overflow-hidden relative">
        <div className="absolute inset-0 -z-10 opacity-60" style={{ background: 'radial-gradient(circle at 50% 0%, rgba(99,102,241,0.25), transparent 60%)' }} aria-hidden />
        <h2 className="font-display text-3xl md:text-5xl font-bold mb-4 tracking-tight text-gradient">
          Empieza por una comunidad
        </h2>
        <p className="text-ink-soft text-lg mb-9 max-w-xl mx-auto">
          Da de alta la finca, cuelga el QR en el portal y mira qué entra la primera semana.
          Gratis hasta {FREE_UNITS} unidades, sin tarjeta y sin hablar con nadie.
        </p>
        <GlassButton href="/signup" className="text-base px-8">Crear cuenta gratis →</GlassButton>
      </GlassCard>
    </section>
  )
}

function Footer() {
  return (
    <footer className="py-10">
      <div className="max-w-6xl mx-auto px-6">
        <div className="hairline mb-8" />
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-2">
            <Image src="/brand/icon.png" alt="" width={22} height={22} className="w-[22px] h-[22px] object-contain" />
            <span className="text-ink-faint text-sm">© {new Date().getFullYear()} Residrix</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-faint">
            <Link href="#pricing" className="hover:text-ink transition-colors">Precios</Link>
            <Link href="/login" className="hover:text-ink transition-colors">Iniciar sesión</Link>
            <Link href="/signup" className="hover:text-ink transition-colors">Empezar</Link>
            <Link href="/legal/aviso-legal" className="hover:text-ink transition-colors">Aviso legal</Link>
            <Link href="/legal/privacidad" className="hover:text-ink transition-colors">Privacidad</Link>
            <Link href="/legal/terminos" className="hover:text-ink transition-colors">Condiciones</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
