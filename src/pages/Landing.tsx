import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Benefits } from '../components/Benefits'
import { ContactForm } from '../components/ContactForm'
import { FAQ } from '../components/FAQ'
import { FinalCTA } from '../components/FinalCTA'
import { Footer } from '../components/Footer'
import { Header } from '../components/Header'
import { TrustBar } from '../components/TrustBar'
import { ForYou } from '../components/ForYou'
import { Offer } from '../components/Offer'
import { Hero } from '../components/Hero'
import { HowItWorks } from '../components/HowItWorks'
import { CookieBanner, FloatingWhatsApp, MobileStickyBar, PrivacyModal } from '../components/Overlays'
import { Stages } from '../components/Stages'
import { Testimonials } from '../components/Testimonials'
import { Urgency } from '../components/Urgency'
import { useReveal } from '../components/ui'

export function Landing() {
  const [privacy, setPrivacy] = useState(false)
  const [cookies, setCookies] = useState(false)
  const location = useLocation()
  useReveal()
  useEffect(() => {
    const id = location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [location.hash])

  return (
    <div className="bg-navy pb-28 sm:pb-0">
      <Header />
      <CookieBanner forceOpen={cookies} onClose={() => setCookies(false)} belowHeader />
      <main>
        <Hero />
        <TrustBar />
        <Offer />
        <ForYou />
        <Benefits />
        <Stages />
        <HowItWorks />
        <Urgency />
        <Testimonials />
        <ContactForm onOpenPrivacy={() => setPrivacy(true)} />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer onOpenPrivacy={() => setPrivacy(true)} onOpenCookies={() => setCookies(true)} />
      <FloatingWhatsApp />
      <MobileStickyBar />
      <PrivacyModal open={privacy} onClose={() => setPrivacy(false)} />
    </div>
  )
}
