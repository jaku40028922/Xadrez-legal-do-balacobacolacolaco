# XequeJá

## Testar no seu computador
Instale o Node.js, abra a pasta no terminal e rode `npm install` e `npm start`. Abra http://localhost:3000 em duas abas.

## Colocar no ar (Render)
1. Crie um repositório no GitHub e envie todos os arquivos desta pasta.
2. Em render.com: New > Blueprint > escolha o repositório. Confira se o plano é o gratuito.
3. O site ganha um endereço .onrender.com. Domínio próprio (sugestão: xequeja.com.br, confira se está livre no registro.br) é ligado em Settings > Custom Domains.

Plano gratuito pode "dormir" sem visitas. Use uma única instância: as partidas ficam na memória e somem se o servidor reiniciar.

## Anúncios
Cadastre o domínio no Google AdSense e aguarde a aprovação. Depois cole o script deles no <head> de public/index.html, troque os blocos class="ad" pelos blocos de anúncio e crie public/ads.txt. Coloque seu e-mail em public/privacidade.html.

## Licenças
O motor Stockfish é GPLv3: mantenha o aviso e disponibilize o código (repositório público resolve a parte do motor; veja https://github.com/nmrugg/stockfish.js). chess.js é BSD.
