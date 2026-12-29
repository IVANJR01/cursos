# Narração "Ouvir explicação"

Botão na abertura da página inicial, logo abaixo dos botões principais. Toca 20 segundos de áudio explicando o percurso, só quando a pessoa aperta. Mostra "voz gerada por IA" e o texto falado.

É a voz da equipe explicando o caminho. Não é, nem deve virar, depoimento de aluno.

## Antes de publicar

O áudio atual foi gerado no plano grátis do ElevenLabs, que não inclui uso comercial. Por isso o botão só aparece na versão de teste (`VERCEL_ENV=preview`); no site publicado, nem o botão nem o arquivo são incluídos.

1. Assinar um plano pago do ElevenLabs.
2. Gerar o áudio **de novo** já com o plano pago (o feito no plano grátis continua sem licença).
3. Trocar o arquivo em `src/assets/` e o import em `src/components/Narration.tsx`.
4. Em `src/components/Hero.tsx`, trocar a condição `__VERCEL_PREVIEW__ ? … : null` pelo `lazy(...)` direto.

Voz: Luciano (`hVw8weIO1Dg5ZSA1BnDH`), modelo `eleven_multilingual_v2`. O texto está em `Narration.tsx` e precisa ser igual ao áudio.
