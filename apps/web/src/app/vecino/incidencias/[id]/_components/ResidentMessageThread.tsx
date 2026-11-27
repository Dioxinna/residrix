'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { Send } from 'lucide-react'
import { toast } from 'sonner'

const MESSAGE_SELECT =
  'id,content,is_internal,created_at,sender_id,profiles!sender_id(full_name)'

interface Message {
  id: string
  content: string
  is_internal: boolean
  created_at: string
  sender_id: string
  profiles: { full_name: string } | null
}

interface Props {
  incidenceId: string
  userId: string
}

export function ResidentMessageThread({ incidenceId, userId }: Props) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [content, setContent] = useState('')
  const [sending, setSending] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [])

  // Carga inicial. El filtro is_internal=false es obligatorio: las notas
  // internas son privadas del administrador y nunca se muestran al vecino.
  useEffect(() => {
    let cancelled = false

    async function load() {
      const { data, error } = await supabase
        .from('incidence_messages')
        .select(MESSAGE_SELECT)
        .eq('incidence_id', incidenceId)
        .eq('is_internal', false)
        .order('created_at', { ascending: true })

      if (cancelled) return
      if (error) {
        toast.error('No se pudieron cargar los mensajes')
        setLoading(false)
        return
      }
      setMessages((data ?? []) as unknown as Message[])
      setLoading(false)
    }

    load()
    return () => { cancelled = true }
  }, [supabase, incidenceId])

  useEffect(() => {
    if (!loading) scrollToBottom()
  }, [loading, scrollToBottom])

  useEffect(() => {
    const channel = supabase
      .channel(`vecino-messages-${incidenceId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'incidence_messages',
        filter: `incidence_id=eq.${incidenceId}`,
      }, async (payload) => {
        // Segunda barrera: aunque el canal entregue la nota interna, aquí se
        // descarta antes de tocar el estado.
        if (payload.new.is_internal) return

        const { data } = await supabase
          .from('incidence_messages')
          .select(MESSAGE_SELECT)
          .eq('id', payload.new.id)
          .eq('is_internal', false)
          .single()

        if (!data) return
        const incoming = data as unknown as Message
        setMessages((prev) => (
          prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
        ))
        setTimeout(scrollToBottom, 50)
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [supabase, incidenceId, scrollToBottom])

  async function sendMessage() {
    const text = content.trim()
    if (!text || sending) return

    setSending(true)
    const { error } = await supabase.from('incidence_messages').insert({
      incidence_id: incidenceId,
      sender_id: userId,
      content: text,
      is_internal: false,
    })
    setSending(false)

    if (error) {
      toast.error('No se pudo enviar el mensaje')
      return
    }
    setContent('')
    setTimeout(scrollToBottom, 50)
  }

  const canSend = !!content.trim() && !sending

  return (
    <section className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[color:var(--glass-border)]">
        <h2 className="text-ink font-semibold text-sm">
          Mensajes{loading ? '' : ` (${messages.length})`}
        </h2>
      </div>

      <div ref={scrollRef} className="max-h-96 overflow-y-auto px-5 py-4">
        {loading ? (
          <p className="text-center text-ink-faint text-sm py-6">Cargando mensajes...</p>
        ) : messages.length === 0 ? (
          <p className="text-center text-ink-faint text-sm py-6">
            Todavía no hay mensajes. Escribe al administrador si necesitas añadir algo.
          </p>
        ) : (
          <ul className="space-y-4">
            {messages.map((msg) => {
              const isOwn = msg.sender_id === userId
              return (
                <li key={msg.id} className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      isOwn
                        ? 'bg-brand text-white'
                        : 'bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] text-ink'
                    }`}
                  >
                    {msg.content}
                  </div>
                  <p className="text-ink-faint text-xs mt-1 px-1">
                    {isOwn ? 'Tú' : msg.profiles?.full_name ?? 'Administración'}
                    {' · '}
                    {formatDistanceToNow(new Date(msg.created_at), { addSuffix: true, locale: es })}
                  </p>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="px-5 py-4 border-t border-[color:var(--glass-border)] space-y-3">
        <label htmlFor="resident-message" className="sr-only">Escribe un mensaje</label>
        <textarea
          id="resident-message"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Escribe un mensaje al administrador..."
          rows={3}
          className="w-full bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-lg px-3 py-2.5 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none"
        />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={sendMessage}
            disabled={!canSend}
            className="inline-flex items-center gap-2 bg-brand hover:bg-brand-soft disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
          >
            <Send size={15} strokeWidth={1.75} />
            {sending ? 'Enviando...' : 'Enviar'}
          </button>
        </div>
      </div>
    </section>
  )
}
