import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Accreditation } from '../components/Accreditation'
import { FAQ } from '../components/FAQ'
import { FinalCTA } from '../components/FinalCTA'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { TrustBar } from '../components/TrustBar'
import { Hero } from '../components/Hero'
import { HowItWorks } from '../components/HowItWorks'
import { Objections } from '../components/Objections'
import { CookieBanner, FloatingWhatsApp, MobileStickyBar, PrivacyModal } from '../components/Overlays'
import { Testimonials } from '../components/Testimonials'
import { useReveal } from '../components/ui'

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
    <div className="bg-navy pb-28 sm:bg-white sm:pb-0">
      <Header />
      <CookieBanner forceOpen={cookies} onClose={() => setCookies(false)} belowHeader />
      <main>
        <Hero />
        <TrustBar />
        <HowItWorks />
        <Objections />
        <Accreditation />
        <Testimonials />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer onOpenPrivacy={() => setPrivacy(true)} onOpenCookies={() => setCookies(true)} />
      <FloatingWhatsApp lift={afterHero} />
      <MobileStickyBar afterHero={afterHero} />
      <PrivacyModal open={privacy} onClose={() => setPrivacy(false)} />
    </div>
  )
}
