import PageHero from '../components/PageHero';

const LAST_UPDATED = 'November 29, 2026';

const services = [
  { name: 'Google', use: 'Google Forms for applications, service hours, and other submissions; Google Slides embedded on the Meetings page; Google Fonts for the typefaces on this site.' },
  { name: 'Cloudinary', use: 'Hosts the photos shown on this site.' },
  { name: 'Vercel', use: 'Hosts this website.' },
  { name: 'SignUpGenius', use: 'Event sign-up pages linked from the Events page.' },
];

const Section = ({ eyebrow, title, children }) => (
  <div style={{ padding: '32px 0', borderTop: '1px solid var(--rule)' }}>
    <div className="eyebrow">{eyebrow}</div>
    <h2 style={{ fontSize: 'clamp(22px, 2.5vw, 28px)', marginTop: 10, marginBottom: 14 }}>{title}</h2>
    <div style={{ fontSize: 16, color: 'var(--muted)', lineHeight: 1.7, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {children}
    </div>
  </div>
);

const Privacy = () => (
  <main>
    <PageHero eyebrow="Privacy" title="Privacy."
      lede="What this website collects, where your information goes when you fill out a chapter form, and the outside services the site uses." />

    <section className="pad-md">
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <Section eyebrow="This Website" title="What the site itself collects">
          <p>Nothing personal. This website has no accounts, no cookies, no analytics or tracking, and no forms on its own pages.</p>
        </Section>

        <Section eyebrow="Chapter Forms" title="When you fill out a form">
          <p>
            Applications, service-hour validations, and other submissions go through Google Forms run by the Hoggard NHS chapter.
            What you enter there is collected by the chapter through Google and used to run the chapter: membership, service hours, and events.
          </p>
          <p>Event sign-ups go through SignUpGenius, which collects the details you enter when you reserve a spot.</p>
        </Section>

        <Section eyebrow="Outside Services" title="Services this site uses">
          <p>
            When you visit, your browser loads fonts, photos, and embedded slides from the services below. Like any website you visit,
            they can see basic technical information such as your IP address and browser type. Each has its own privacy policy.
          </p>
          <div style={{ marginTop: 4 }}>
            {services.map((s) => (
              <div key={s.name} style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: 16, padding: '12px 0', borderBottom: '1px solid var(--rule)' }}>
                <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, color: 'var(--navy-ink)' }}>{s.name}</div>
                <div style={{ fontSize: 15 }}>{s.use}</div>
              </div>
            ))}
          </div>
        </Section>

        <Section eyebrow="Photos" title="Photos of members">
          <p>Photos on this site are from chapter events. If you would like a photo of yourself removed, email the chapter and we will take it down.</p>
        </Section>

        <Section eyebrow="Questions" title="Contact">
          <p>
            For questions about this page, or to ask about information you submitted, email the chapter at{' '}
            <a href="mailto:jthhonorsociety@gmail.com" style={{ color: 'var(--navy)' }}>jthhonorsociety@gmail.com</a>{' '}
            or the faculty adviser, Hunter Moody, at{' '}
            <a href="mailto:hunter.moody@nhcs.net" style={{ color: 'var(--navy)' }}>hunter.moody@nhcs.net</a>.
          </p>
          <p style={{ fontSize: 13, fontStyle: 'italic' }}>Last updated {LAST_UPDATED}.</p>
        </Section>
      </div>
    </section>
  </main>
);

export default Privacy;
