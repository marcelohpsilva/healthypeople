import { motion } from 'framer-motion';

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

/** Passo a passo animado do "Compartilhar > Adicionar à Tela de Início". */
export function InstallGuide() {
  const steps = [
    { icon: '⬆️', text: 'Toque em Compartilhar, na barra do Safari (o quadrado com a seta).' },
    { icon: '➕', text: 'Role e toque em "Adicionar à Tela de Início".' },
    { icon: '✅', text: 'Toque em "Adicionar". Depois abra o app pelo ícone novo.' },
  ];
  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-display text-xl">Instale na tela inicial</h2>
      <p className="text-sm text-mute">Assim o app abre em tela cheia, como um app de verdade. No app instalado você entra de novo com o código do email.</p>
      {steps.map((s, i) => (
        <motion.div
          key={i}
          className="card flex items-center gap-4 p-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 + i * 0.5 }}
        >
          <motion.span className="text-3xl" animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 1.4, delay: i * 0.5 }}>
            {s.icon}
          </motion.span>
          <span className="text-sm">
            <b>{i + 1}.</b> {s.text}
          </span>
        </motion.div>
      ))}
      <motion.div className="mx-auto text-4xl" animate={{ y: [0, 12, 0] }} transition={{ repeat: Infinity, duration: 1.2 }}>
        ⬇️
      </motion.div>
    </div>
  );
}
