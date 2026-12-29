import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Accreditation } from '../components/Accreditation'
import { FAQ } from '../components/FAQ'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { TrustBar } from '../components/TrustBar'
import { Hero } from '../components/Hero'
import { HowItWorks } from '../components/HowItWorks'
import { Offer } from '../components/Offer'
import { CookieBanner, FloatingWhatsApp, MobileStickyBar } from '../components/Overlays'
import { SocialProof } from '../components/SocialProof'
import { Testimonials } from '../components/Testimonials'
import { useReveal } from '../components/ui'

export function Landing() {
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
        <SocialProof />
        <Testimonials />
        <HowItWorks />
        <Offer />
        <Accreditation />
        <FAQ />
      </main>
      <Footer onOpenCookies={() => setCookies(true)} />
      <FloatingWhatsApp />
      <MobileStickyBar afterHero={afterHero} />
    </div>
  )
}
