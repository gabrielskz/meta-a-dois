# Meta a dois

Desafio do casal: juntar **R$ 40.200 em 2027**. Cada um tem uma cartela de 1 a 200. Guardou R$ 10, pinta o 10. Cada cartela completa soma R$ 20.100.

- **Nossa meta:** total dos dois, placar de quem está na frente e últimos valores guardados. Cada número pintado acende uma das 400 janelas da cidade.
- **Uma aba por pessoa:** azul e amarela. Cada celular pinta só a cartela do seu dono.
- O app só registra os valores. Ele não movimenta dinheiro.

## Como funciona

Site estático em `public/`, sem etapa de build, e duas funções do Netlify em `netlify/functions/`. O progresso fica no Netlify Blobs, com um registro por número pintado.

A senha fica na variável de ambiente `SENHA_DO_CASAL`, no painel do Netlify. Para trocá-la, mude a variável e publique de novo; todos os aparelhos precisam entrar outra vez.

## Publicar

Cada mudança enviada para a branch `main` é publicada pelo Netlify em https://cartela-do-casal-40200.netlify.app.

## Rodar no computador

```sh
npm install
npm run dev   # http://localhost:8888, senha "teste", dados só na memória
npm test
```
