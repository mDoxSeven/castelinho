const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const cp = require("node:child_process");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");
const versaoAtual = require("../apps/desktop/package.json").version;

function executar(exe, args, node = false) {
  const ambiente = { ...process.env };
  if (node) ambiente.ELECTRON_RUN_AS_NODE = "1";
  else delete ambiente.ELECTRON_RUN_AS_NODE;
  return cp.execFileSync(exe, args, { env: ambiente, windowsHide: true, timeout: 180000, encoding: "utf8" });
}

function main() {
  const temporario = fs.mkdtempSync(path.join(os.tmpdir(), "castelinho-atualizacao-"));
  const antigo = path.join(temporario, "versao-anterior");
  const novo = path.join(temporario, "versao-nova");
  try {
    const anterior = path.resolve(process.argv[2] || "release/Castelinho-PDV-Instalador-0.3.2-x64.exe");
    const atual = path.resolve(`release/Castelinho-PDV-Instalador-${versaoAtual}-x64.exe`);
    for (const [exe, destino] of [[anterior, antigo], [atual, novo]]) {
      executar(exe, ["--verificar-pacote", destino]);
      if (fs.existsSync(destino + ".erro.txt")) throw new Error(fs.readFileSync(destino + ".erro.txt", "utf8"));
      assert.ok(fs.existsSync(path.join(destino, "verificacao-ok.txt")));
    }
    const arquivoDb = path.join(temporario, "pizzaria.db");
    const moduloAntigo = path.join(antigo, "resources/app/node_modules/@castelinho/db");
    executar(path.join(antigo, "Castelinho PDV.exe"), ["-e", `
      const m=require(${JSON.stringify(moduloAntigo)}),db=m.openDatabase(${JSON.stringify(arquivoDb)});
      const admin=m.autenticarPorPin(db,'1010');m.alterarPinUsuario(db,admin,'739281');
      const cliente=Number(db.prepare("INSERT INTO clientes(nome,telefone,telefone_normalizado) VALUES('Cliente real da pizzaria','11999999999','11999999999')").run().lastInsertRowid);
      const pedido=m.abrirComanda(db,{tipo:'balcao',clienteId:cliente,usuarioAberturaId:admin.id});
      db.prepare("INSERT INTO comanda_itens(comanda_id,tipo,quantidade,preco_unitario_centavos,criado_por_usuario_id) VALUES(?,'produto',1,850,?)").run(pedido.id,admin.id);
      db.prepare("INSERT INTO insumos(nome,unidade,estoque_atual,estoque_minimo) VALUES('Ingrediente real preservado','g',4300,100)").run();
      db.close();
    `], true);
    const moduloNovo = path.join(novo, "resources/app/node_modules/@castelinho/db");
    const verificacao = executar(path.join(novo, "Castelinho PDV.exe"), ["-e", `
      const assert=require('node:assert/strict'),m=require(${JSON.stringify(moduloNovo)});
      const db=m.openDatabase(${JSON.stringify(arquivoDb)});
      db.prepare('VACUUM INTO ?').run(${JSON.stringify(path.join(temporario, "castelinho-antes-cardapio.db"))});
      m.aplicarCardapioCastelinho(db);
      assert.ok(m.autenticarPorPin(db,'739281'));
      assert.equal(db.prepare("SELECT preco_unitario_centavos FROM comanda_itens").get().preco_unitario_centavos,850);
      assert.equal(db.prepare("SELECT estoque_atual FROM insumos WHERE nome='Ingrediente real preservado'").get().estoque_atual,4300);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM clientes WHERE deleted_at IS NULL").get().n,1);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sabores WHERE deleted_at IS NULL").get().n,67);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM produtos WHERE deleted_at IS NULL").get().n,59);
      const adminAtual=m.autenticarPorPin(db,'739281');
      const pedidoNovo=m.abrirComanda(db,{tipo:'retirada',usuarioAberturaId:adminAtual.id});
      const tamanho=db.prepare("SELECT id FROM tamanhos WHERE codigo='pequena'").get();
      const sabor=db.prepare("SELECT id FROM sabores WHERE nome='Calabresa'").get();
      m.adicionarItemPizza(db,{comandaId:pedidoNovo.id,tamanhoId:tamanho.id,saborIds:[sabor.id],criadoPorUsuarioId:adminAtual.id});
      m.adicionarItemPizza(db,{comandaId:pedidoNovo.id,tamanhoId:tamanho.id,saborIds:[sabor.id],criadoPorUsuarioId:adminAtual.id});
      const comBrinde=m.buscarComandaComItens(db,pedidoNovo.id);
      assert.equal(comBrinde.itens.filter(i=>i.bebidaPromocional&&!i.canceladoEm).length,2);
      assert.equal(comBrinde.itens.find(i=>i.bebidaPromocional&&!i.canceladoEm).precoUnitarioCentavos,0);
      const comCoca=m.definirBebidaPromocional(db,pedidoNovo.id,'coca',adminAtual.id);
      assert.equal(comCoca.totalCentavos,comBrinde.totalCentavos+600);
      m.cancelarComanda(db,pedidoNovo.id,'Verificacao automatizada da atualizacao',adminAtual.id);
      assert.equal(m.buscarComandaPorId(db,pedidoNovo.id),null);
      assert.deepEqual(db.pragma('foreign_key_check'),[]);
      console.log('Migracao real para ${versaoAtual}: PIN, cliente, pedido, preco gravado e estoque preservados. Cardapio aplicado e integridade OK.');db.close();
    `], true);
    console.log(verificacao.trim());
    const hash = p => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
    for (const [instalado, fonte] of [
      ["resources/app/out/main/index.js", "apps/desktop/out/main/index.js"],
      ["resources/app/out/preload/index.js", "apps/desktop/out/preload/index.js"],
      ["resources/app/node_modules/@castelinho/printing/dist/layouts.js", "packages/printing/dist/layouts.js"],
      ["resources/app/node_modules/@castelinho/db/dist/repositories/comandas.js", "packages/db/dist/repositories/comandas.js"],
      ["resources/app/node_modules/@castelinho/db/dist/migrations/0015_bebida_promocional.js", "packages/db/dist/migrations/0015_bebida_promocional.js"],
      ["resources/display/dist/index.html", "apps/display/dist/index.html"],
    ]) assert.equal(hash(path.join(novo, instalado)), hash(fonte), `Arquivo desatualizado no instalador: ${instalado}`);
    assert.equal(hash(path.join(novo, "resources/app/out/renderer/index.html")), hash("apps/desktop/out/renderer/index.html"));
    assert.equal(JSON.parse(fs.readFileSync(path.join(novo, "resources/app/package.json"), "utf8")).version, versaoAtual);
    assert.ok(fs.existsSync(path.join(novo, "resources/display/dist/index.html")));
    assert.ok(fs.existsSync(path.join(novo, "Desinstalar Castelinho PDV.exe")));
    console.log("Instalador completo e atualizado:", JSON.stringify({ bytes: fs.statSync(atual).size, sha256: hash(atual) }));
  } finally {
    const alvo = path.resolve(temporario);
    assert.ok(alvo.startsWith(path.resolve(os.tmpdir()) + path.sep) && path.basename(alvo).startsWith("castelinho-atualizacao-"));
    fs.rmSync(alvo, { recursive: true, force: true });
  }
}

try { main(); } catch (erro) { console.error(erro); process.exitCode = 1; }
