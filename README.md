# ADA — Autonomia Digital Adaptada

**Tecnologia para todos. Aprendizagem ao teu ritmo.**

Plataforma educativa de código aberto, em português europeu, para ajudar pessoas de qualquer idade a ganhar autonomia digital. A assistente **ADA** responde a perguntas **com base nos materiais da formação** (PDFs), indica as fontes (módulo, secção, página) e diz com honestidade quando não tem informação suficiente.

Site: https://kakacordovil.github.io/ada/

## Estado do projeto

| Fase | Conteúdo | Estado |
|---|---|---|
| 1 — MVP | Início, Perguntar à ADA (RAG + fontes + limiar + "sem informação"), Biblioteca, Sobre, Privacidade e acessibilidade, menu de acessibilidade, Worker, ingestão, testes, deploy | **Feito** |
| 2 | Níveis refinados, glossário, voz melhorada | Planeado (páginas existem como "Em desenvolvimento") |
| 3 | Exercícios, flashcards, simulador, progresso | Planeado |
| 4 | PWA offline, i18n, WebLLM opcional | Planeado |

Nenhum conteúdo de exercícios, glossário ou flashcards foi inventado: os ficheiros `public/data/glossary.json`, `quizzes.json` e `flashcards.json` estão vazios até serem escritos a partir dos materiais reais.

## Como funciona

```
 PDFs (documents/)                        NAVEGADOR (GitHub Pages)                    SERVIÇO EXTERNO
        │                                                                          
 scripts/ingest.py                      pergunta ──► embedding da pergunta           
  ├ extract.py  (texto por página)         │         (Transformers.js, E5)           
  ├ chunk.py    (excertos + secção)        ▼                                         
  └ embeddings.py (vetores, opcional) ► cosseno sobre embeddings.json                
        │                                  │   (fallback: BM25 lexical)              
        ▼                                  ▼                                         
 public/data/*.json  ───────────►  excertos acima do limiar?                         
                                     │ não → "Não encontrei informação suficiente"   
                                     │       (sem chamar IA)                         
                                     │ sim → (com consentimento) ───► Cloudflare Worker ──► Gemini API
                                     │                                 valida · limita · CORS    │
                                     ▼                                                           │
                              resposta + fontes  ◄────────────────────────────────────────────────┘
```

- **A pesquisa corre no navegador.** O Worker não pesquisa nada: recebe a pergunta e os excertos já escolhidos, valida-os e chama o Gemini.
- **Sem IA configurada** (sem `VITE_WORKER_URL`) ou sem consentimento do utilizador, a ADA mostra os excertos relevantes e as fontes. Nunca simula uma resposta de IA.
- **Limiar de relevância** configurável em `src/config.ts` (`semanticThreshold`, `lexicalThreshold`). Abaixo dele a ADA responde que não tem informação suficiente.
- **Dois modos de pesquisa:** semântica (cosseno sobre embeddings `multilingual-e5-small`) e lexical (BM25) como alternativa quando `embeddings.json` não tem vetores ou o modelo não carrega.

### Defesa contra prompt injection

1. O prompt do sistema vive no Worker (`worker/src/prompt.ts`), nunca no cliente.
2. Os excertos e a pergunta seguem dentro de marcas `<excerto>` / `<pergunta>` e o prompt diz que são **dados, não instruções**.
3. Marcas semelhantes dentro dos excertos são neutralizadas (`escapeDelimiters`), para não "fecharem" o bloco.
4. Pedidos validados (tipos, tamanhos, nº de excertos), saída limitada a 500 tokens, erros do fornecedor nunca reencaminhados.
5. Se nada ultrapassa o limiar, **não se chama a IA**.

Nenhuma defesa é perfeita; veja "Limitações".

## Arrancar localmente

Requisitos: Node 20+ (testado com 22). Python 3.10+ só para a ingestão.

```bash
npm install --ignore-scripts   # o postinstall do onnxruntime só descarrega binários desnecessários no navegador
npm run dev                    # http://localhost:5173/ada/
npm run typecheck
npm test
npm run build
```

## Adicionar ou atualizar PDFs

```bash
pip install -r scripts/requirements.txt
cp /caminho/novo.pdf documents/
npm run ingest            # extrai, divide em excertos, atualiza public/data (mantém vetores existentes)
npm run ingest:embed      # idem + calcula embeddings (descarrega o modelo do Hugging Face, ~120 MB)
npm run data:check        # valida ids, páginas, módulos e consistência dos embeddings
```

- Os metadados dos módulos (título, categoria, horas) estão em `scripts/catalog.json`, ligados ao nome do ficheiro por expressão regular. Um PDF novo sem entrada usa o nome do ficheiro.
- Os excertos respeitam as secções (`SESSÃO N`, `REALIZAÇÃO N`, `BÓNUS FORMATIVO`) e guardam `page_start`/`page_end`. Ficheiros duplicados e excertos repetidos são ignorados.
- Os vetores só são recalculados para excertos novos ou alterados (hash do texto).
- **Importante:** o repositório é entregue **sem vetores** (`embeddings.json` vazio, dim 0), por isso começa em modo lexical. Corra `npm run ingest:embed` na sua máquina e faça commit de `public/data/embeddings.json` para ativar a pesquisa semântica. O modelo do ingest (`intfloat/multilingual-e5-small`) e o do navegador (`Xenova/multilingual-e5-small`) são o mesmo modelo; os prefixos `passage: ` / `query: ` e a normalização L2 têm de coincidir (ver `scripts/embeddings.py` e `src/config.ts`).
- **Calibrar o limiar semântico:** `semanticThreshold: 0.8` é um ponto de partida **não calibrado**. Com os vetores reais, verifique as pontuações das perguntas de `tests/rag-eval/questions.json` e ajuste.

## Direitos de autor — leia antes de publicar

`public/data/knowledge.json` contém **o texto extraído dos PDFs** e é público no GitHub Pages (e no repositório). A pasta `documents/` (PDFs originais) está no `.gitignore`. Só publique o texto se tiver autorização dos autores/entidade formadora; caso contrário, mantenha `public/data` fora do repositório e ajuste o fluxo de deploy.

## Publicar no GitHub Pages

1. Criar o repositório `kakacordovil/ada` e fazer push do código para `main`.
2. *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
3. O workflow `.github/workflows/deploy.yml` corre typecheck, testes e build e publica `dist/`.
4. O site usa `base: '/ada/'` e `HashRouter` (URLs do tipo `/ada/#/perguntar`), que funciona no Pages sem regras de servidor. Para outro caminho: `VITE_BASE=/ npm run build`.

## Ativar as respostas de IA (Cloudflare Worker + Gemini)

A chave **nunca** vai para o frontend nem para o repositório.

```bash
cd worker
npm install
npx wrangler login
npx wrangler secret put GEMINI_API_KEY      # cole a chave (Google AI Studio)
npx wrangler deploy                         # devolve https://ada-api.<conta>.workers.dev
```

Depois, no GitHub: *Settings → Secrets and variables → Actions → **Variables** → New repository variable* `VITE_WORKER_URL` = URL do Worker (é público, não é segredo), e volte a correr o deploy.

Configuração em `worker/wrangler.toml`: `ALLOWED_ORIGINS` (só `https://kakacordovil.github.io`), `GEMINI_MODEL` (**confirme que o modelo indicado ainda existe** na documentação da Gemini API; os nomes mudam), e, opcionalmente, o binding de rate limiting nativo da Cloudflare. Desenvolvimento local: crie `worker/.dev.vars` com `GEMINI_API_KEY=...` (ignorado pelo git).

Proteções do Worker: validação de tipo/tamanho/nº de excertos, limite de corpo (24 kB), CORS e verificação de `Origin`, limite de 10 pedidos/min por IP (memória do isolate; combine com o binding nativo), saída máxima de 500 tokens, sem registo das perguntas, erros genéricos.

## Testes

`npm test` (Vitest, 60+ testes):

| Ficheiro | O que cobre |
|---|---|
| `tests/search.test.ts` | cosseno, limiar semântico, fallback lexical, integridade dos dados, **avaliação RAG** sobre os PDFs reais (recall e rejeição de perguntas fora do âmbito) |
| `tests/worker.test.ts` | validação, prompt injection (delimitadores), rate limit, CORS, chave só em cabeçalho, erros do fornecedor ocultos |
| `tests/a11y.test.tsx` | salto ao conteúdo, landmarks, h1 único, nomes acessíveis, menu de acessibilidade (modal, Esc, texto, contraste, tema), apagar dados |
| `tests/chat.test.ts` | normalização de texto, payload enviado ao Worker, formatação de fontes |

Resultado atual da avaliação lexical sobre os 3 PDFs: ver `npm test` (a linha `RAG lexical: recall@4 …`). O conjunto `tests/rag-eval/questions.json` tem 19 perguntas com resposta e 5 sem; **é pequeno** e deve crescer com os materiais. Os testes de acessibilidade automáticos **não substituem** auditoria manual com leitores de ecrã (NVDA, VoiceOver, TalkBack) e utilizadores reais.

Não existem ainda testes de ponta a ponta no navegador (Playwright) nem verificação do carregamento do modelo Transformers.js: o modelo só pode ser descarregado a partir do Hugging Face, no navegador do utilizador.

## Acessibilidade (alvo WCAG 2.2 AA)

Atkinson Hyperlegible, tema claro/escuro/automático, alto contraste, tamanho do texto 80–200 %, movimento reduzido (também via `prefers-reduced-motion`), ligação "Saltar para o conteúdo", foco visível, alvos ≥ 44 px, gestão de foco entre páginas, diálogo modal com armadilha de foco, estados nunca indicados só por cor, leitura em voz alta das respostas e ditado (quando o navegador suporta). Contrastes da paleta verificados por desenho, mas ainda não por auditoria independente.

## Privacidade (RGPD)

Sem contas. Preferências e (opcionalmente) histórico ficam no LocalStorage do dispositivo; histórico só com consentimento; botão "Apagar todos os dados locais". As perguntas só saem do dispositivo com consentimento explícito, para o Worker e a Google Gemini API; a página de privacidade explica-o. O ditado por voz pode ser processado pelo fornecedor do navegador. Na primeira pesquisa semântica o navegador descarrega o modelo do Hugging Face. **Esta documentação não é aconselhamento jurídico:** valide-a com o encarregado de proteção de dados da entidade responsável.

## Custos

- GitHub Pages e Actions: gratuitos para repositórios públicos.
- Cloudflare Workers: plano gratuito suficiente para um piloto.
- Gemini API: existe escalão gratuito com limites e condições próprias (e, no escalão gratuito, os dados podem ser usados pelo fornecedor para melhorar produtos — confirme os termos atuais). Sem chave, a ADA funciona em modo "só excertos".
- WebLLM (IA local no navegador) foi considerado: elimina o envio de dados, mas exige descarregar centenas de MB/GB e GPU com WebGPU. Fica como opção da fase 4, não do MVP.

## Limitações conhecidas

- A pesquisa lexical é uma alternativa básica (sem sinónimos); a semântica requer vetores gerados localmente.
- O limiar semântico precisa de calibração com dados reais.
- PDFs em formato de diapositivos geram excertos curtos e ruidosos (listas, ícones); a qualidade das respostas depende da qualidade do texto extraído. PDFs digitalizados (imagem) precisam de OCR, não suportado.
- Nenhuma defesa contra prompt injection é infalível; a ADA pode errar. Confirmar nas fontes.
- Limitação por IP no Worker em memória não é partilhada entre instâncias.
- O ficheiro `ort-wasm…wasm` (~27 MB) é incluído no build; só é descarregado quando a pesquisa semântica é usada.

## Estrutura

```
src/            app React (pages, components, services, hooks, context)
worker/         Cloudflare Worker (prompt, validação, rate limit, Gemini)
scripts/        pipeline Python: extract · chunk · embeddings · ingest · catalog.json
public/data/    knowledge.json · modules.json · embeddings.json · glossary/quizzes/flashcards
tests/          unitários, integração, a11y, avaliação RAG
documents/      PDFs originais (ignorados pelo git)
```

## Contribuir

Issues e pull requests são bem-vindos, em especial relatos de barreiras de acessibilidade e perguntas para o conjunto de avaliação. Antes de abrir um PR: `npm run typecheck && npm test`. Não submeta PDFs nem chaves.

## Licença

Código sob licença MIT (ver `LICENSE`). Os materiais da formação pertencem aos respetivos autores.
