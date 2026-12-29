# Provas sociais pelo painel

Em Ajustes > Provas sociais (`/admin/depoimentos`), a equipe envia prints, cobre dados e publica ou esconde.

- A tarja é cheia e desenhada no aparelho antes do envio. O original não sai do aparelho.
- Publicar exige marcar que o aluno autorizou e que não há certificado, documento nem dados pessoais. O banco também recusa publicação sem autorização.
- Bucket `proof-photos` privado. O visitante abre a foto por link de 1 hora, só enquanto ela está publicada.
- Sem a migração `20261229010000_fotos_provas.sql`, o site segue sem a seção.
- Arquivos: `src/lib/proofPhotos.ts`, `src/pages/admin/ProofPhotos.tsx`, `src/pages/admin/PhotoCover.tsx`, `src/components/SocialProof.tsx`.

Sem foto publicada, a seção não aparece. As mensagens fixas saíram em 28/12/2026, a pedido do responsável.
