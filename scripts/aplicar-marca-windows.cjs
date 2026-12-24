const { readFile, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { NtExecutable, NtExecutableResource, Data, Resource } = require(
  require.resolve("resedit", { paths: [require.resolve("app-builder-lib")] }),
);

// Aplica a identidade visual sem depender do download de ferramentas nativas.
// react-icons ja esta incorporado no bundle da interface pelo Vite.
module.exports = async function aplicarMarcaWindows(contexto) {
  if (contexto.electronPlatformName !== "win32") return;
  const caminhoIcone = await contexto.packager.getIconPath();
  if (!caminhoIcone) throw new Error("Icone do Castelinho nao encontrado.");
  const caminhoExe = join(contexto.appOutDir, "Castelinho PDV.exe");
  const exe = NtExecutable.from(await readFile(caminhoExe));
  const recursos = NtExecutableResource.from(exe);
  const icone = Data.IconFile.from(await readFile(caminhoIcone));
  const grupos = Resource.IconGroupEntry.fromEntries(recursos.entries);
  for (const grupo of grupos.length ? grupos : [{ id: 1, lang: 1033 }]) {
    Resource.IconGroupEntry.replaceIconsForResource(
      recursos.entries,
      grupo.id,
      grupo.lang,
      icone.icons.map((item) => item.data),
    );
  }
  const versao = Resource.VersionInfo.fromEntries(recursos.entries)[0];
  if (versao) {
    versao.setStringValues({ lang: 1033, codepage: 1200 }, {
      CompanyName: "Pizzaria Castelinho",
      FileDescription: "Castelinho PDV",
      ProductName: "Castelinho PDV",
      OriginalFilename: "Castelinho PDV.exe",
      InternalName: "Castelinho PDV",
    });
    versao.setFileVersion(contexto.packager.appInfo.version, 1033);
    versao.setProductVersion(contexto.packager.appInfo.version, 1033);
    versao.outputToResourceEntries(recursos.entries);
  }
  recursos.outputResource(exe);
  await writeFile(caminhoExe, Buffer.from(exe.generate()));
  console.log("Marca Castelinho aplicada ao executavel do Windows.");
};
