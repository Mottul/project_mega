/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  // Die Rechner-PWA hat eigene Quellen (vite.pwa.config.ts, src/pwa/build/sources.ts)
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: {
        // `quer:` Handy quer und breite, niedrige Fenster (RTA) – dieselbe Grenze wie die
        // Kopfzeile der Rechner-PWA (src/pwa/pwa.css): Die Höhe entscheidet, ein Tablet quer ist
        // hoch genug für die Anordnung hochkant. Ab 500 px Breite: Mit offener Tastatur ist ein
        // Handy auch hochkant breiter als hoch (B70). Als Bildschirm (nicht als Plugin-Variante)
        // steht sie im CSS hinter `sm:` bis `2xl:` und gewinnt gegen deren Höhen und Abstände.
        quer: { raw: '(orientation: landscape) and (min-width: 500px) and (max-height: 500px)' }
      },
      colors: {
        // Semantische Tokens (CSS-Variablen in assets/main.css), shadcn-aehnlich
        background: 'hsl(var(--background) / <alpha-value>)',
        foreground: 'hsl(var(--foreground) / <alpha-value>)',
        card: 'hsl(var(--card) / <alpha-value>)',
        muted: 'hsl(var(--muted) / <alpha-value>)',
        'muted-foreground': 'hsl(var(--muted-foreground) / <alpha-value>)',
        border: 'hsl(var(--border) / <alpha-value>)',
        input: 'hsl(var(--input) / <alpha-value>)',
        ring: 'hsl(var(--ring) / <alpha-value>)',
        primary: 'hsl(var(--primary) / <alpha-value>)',
        'primary-foreground': 'hsl(var(--primary-foreground) / <alpha-value>)',
        accent: 'hsl(var(--accent) / <alpha-value>)',
        'accent-foreground': 'hsl(var(--accent-foreground) / <alpha-value>)',
        // Rot als volle Fläche (Knöpfe, „Live“); Fehlertext, -rahmen und -tönung: danger
        destructive: 'hsl(var(--destructive) / <alpha-value>)',
        'destructive-foreground': 'hsl(var(--destructive-foreground) / <alpha-value>)',
        // Status: Erfolg, Warnung/Auftrag, Fehler – je Theme in assets/main.css
        success: 'hsl(var(--success) / <alpha-value>)',
        warning: 'hsl(var(--warning) / <alpha-value>)',
        'warning-foreground': 'hsl(var(--warning-foreground) / <alpha-value>)',
        danger: 'hsl(var(--danger) / <alpha-value>)',
        // Farbreihe des Startbildschirms (Kategorie-Titel B31, Favoriten-Kategorien) – Werte in
        // assets/kategorien.css, nur in der App
        'kat-tuerkis': 'hsl(var(--kat-tuerkis) / <alpha-value>)',
        'kat-blau': 'hsl(var(--kat-blau) / <alpha-value>)',
        'kat-violett': 'hsl(var(--kat-violett) / <alpha-value>)',
        'kat-magenta': 'hsl(var(--kat-magenta) / <alpha-value>)',
        'kat-pink': 'hsl(var(--kat-pink) / <alpha-value>)',
        'kat-grau': 'hsl(var(--kat-grau) / <alpha-value>)'
      },
      // Akzent als Schrift: im hellen Design dunkler als der Akzent der Flächen und Rahmen, sonst
      // wäre er dort zu blass (lib/accent.ts). Gilt für `text-primary` samt hover:, marker: und /70;
      // auf Schwarz `text-[hsl(var(--primary))]` nehmen
      textColor: {
        primary: 'hsl(var(--primary-text) / <alpha-value>)'
      },
      borderRadius: {
        lg: '0.625rem',
        md: '0.5rem',
        sm: '0.375rem'
      }
    }
  },
  plugins: [
    // `light:`-Variante (Hell-Theme = Klasse .light am <html>) für Farben ohne Token
    // (Datenfarben wie konvex/konkav, Hintergründe von Wellenform und PDF-Ansicht).
    function ({ addVariant }) {
      addVariant('light', '.light &')
    },
    // `finger:`-Variante (lib/finger.ts: zuletzt mit dem Finger bedient) – nur in der App. Mit
    // `:where` zählt sie nicht mehr als die Klasse selbst: `group-hover:` und `focus-visible:`
    // gewinnen weiter.
    function ({ addVariant }) {
      addVariant('finger', ':where([data-finger]) &')
    }
  ]
}
