import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePresell } from '../catalog/PresellContext'
import { loadAnswers, storeAnswers } from '../lib/journey'

/** Depois de deixar o contato, a pessoa pode seguir sozinha até a matrícula, sem esperar a equipe. */
export function LeadNextStep({ nome, telefone, onGo }: { nome: string; telefone: string; onGo?: () => void }) {
  const { prep } = usePresell()
  if (!prep?.checkoutAvailable) return null
  return (
    <div>
      <Link
        to="/comecar"
        onClick={() => {
          // O contato já foi salvo: o percurso não pede de novo.
          storeAnswers({ ...loadAnswers(), nome: nome.trim(), telefone, salvo: true })
          onGo?.()
        }}
        className="btn-primary w-full"
      >
        Fazer minha matrícula agora <ArrowRight className="h-5 w-5" aria-hidden />
      </Link>
      <p className="mt-2 text-center text-sm text-navy/70">São 5 perguntas rápidas até a matrícula.</p>
    </div>
  )
}
