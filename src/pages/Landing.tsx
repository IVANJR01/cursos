import { lazy, Suspense, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Accreditation } from '../components/Accreditation'
import { Benefits } from '../components/Benefits'
import { FAQ } from '../components/FAQ'
import { FinalCTA } from '../components/FinalCTA'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { TrustBar } from '../components/TrustBar'
import { Hero } from '../components/Hero'
import { ForYou } from '../components/ForYou'
import { HowItWorks } from '../components/HowItWorks'
import { Offer } from '../components/Offer'
import { CookieBanner, FloatingWhatsApp, MobileStickyBar, PrivacyModal } from '../components/Overlays'
import { Stages } from '../components/Stages'
import { Testimonials } from '../components/Testimonials'
import { Urgency } from '../components/Urgency'
import { useReveal } from '../components/ui'

// O formulário traz a validação junto; carregar à parte deixa a abertura no celular mais leve.
const ContactForm = lazy(() => import('../components/ContactForm').then((module) => ({ default: module.ContactForm })))

export function Landing() {
  const [privacy, setPrivacy] = useState(false)
  const [cookies, setCookies] = useState(false)
  const [afterHero, setAfterHero] = useState(false)
  const location = useLocation()
  useReveal()
  useEffect(() => {
    const id = location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [location.hash])
  useEffect(() => {
    const onScroll = () => {
      const cta = document.getElementById('hero-cta')
      if (!cta) {
        setAfterHero(window.scrollY > 420)
        return
      }
      const rect = cta.getBoundingClientRect()
      const ctaVisible = rect.bottom > 72 && rect.top < window.innerHeight
      setAfterHero(window.scrollY > 120 && !ctaVisible)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <div className="bg-white">
      <Header />
      <CookieBanner forceOpen={cookies} onClose={() => setCookies(false)} />
      <main>
        <Hero />
        <TrustBar />
        <Offer />
        <ForYou />
        <Benefits />
        <Stages />
        <HowItWorks />
        <Urgency />
        <Accreditation />
        <Testimonials />
        <Suspense fallback={<section id="contato" className="min-h-[820px] bg-navy lg:min-h-[640px]" aria-busy="true" />}>
          <ContactForm onOpenPrivacy={() => setPrivacy(true)} />
        </Suspense>
        <FAQ />
        <FinalCTA />
      </main>
      <Footer onOpenPrivacy={() => setPrivacy(true)} onOpenCookies={() => setCookies(true)} />
      <FloatingWhatsApp />
      <MobileStickyBar afterHero={afterHero} />
      <PrivacyModal open={privacy} onClose={() => setPrivacy(false)} />
    </div>
  )
}
