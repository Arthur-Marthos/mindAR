/* app.js - MindAR + Three.js example
   Suposições:
   - imagem.mind e cenario.glb estão na mesma pasta que index.html
   - o modelo GLB foi exportado do Blender com unidades em metros (recomendado)
*/

(async () => {
  // Espera DOM pronto
  if (document.readyState === "loading") {
    await new Promise(res => document.addEventListener("DOMContentLoaded", res));
  }

  // Container
  const container = document.querySelector("#ar-container");

  // Inicializa MindAR (usando a versão UMD exposta em window.MINDAR)
  const mindarThree = new window.MINDAR.IMAGE.MindARThree({
    container: container,
    imageTargetSrc: "./imagem.mind", // coloque aqui seu arquivo .mind
    maxTrack: 1, // 1 alvo por vez
  });

  const { renderer, scene, camera } = mindarThree;

  // Ajustes do renderer (opcionais)
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 0); // transparente por cima da câmera

  // Luz básica
  const ambient = new THREE.HemisphereLight(0xffffff, 0x444444, 1.0);
  scene.add(ambient);
  const dir = new THREE.DirectionalLight(0xffffff, 0.8);
  dir.position.set(0, 4, 2);
  scene.add(dir);

  // Cria um anchor (alvo 0 -> corresponde ao primeiro alvo dentro do .mind)
  const anchor = mindarThree.addAnchor(0);

  // Carregador GLTF
  const loader = new THREE.GLTFLoader();

  // Dados físicos que usamos para dimensionar o modelo automaticamente:
  const A4_WIDTH_METERS = 0.210;   // largura física da folha A4 em metros (210 mm)
  const DESIRED_BASE_WIDTH_M = 2.0; // queremos um "base" de 2m x 2m -> 4m²

  // Carrega o modelo GLB
  loader.load("./cenario.glb", (gltf) => {

    const model = gltf.scene;
    // Atualiza transform para cálculo correto de bounding box
    model.updateMatrixWorld(true);

    // Rotaciona para ficar plano horizontal: (dependendo do seu modelo, ajuste)
    // Faz o "chão" do modelo ficar paralelo ao plano da imagem.
    model.rotation.x = -Math.PI / 2;

    // Calcular bounding box do modelo (em unidades do modelo)
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    let modelWidthUnits = size.x; // largura em unidades do modelo (geralmente metros se exportou em metros)

    // Se por algum motivo modelWidthUnits == 0, previne divisão por zero:
    if (modelWidthUnits === 0) modelWidthUnits = 1;

    // Fórmula geral para o fator de escala:
    // scaleFactor = (desiredWidth_m / A4_width_m) / modelWidthUnits
    // Explicação: MindAR mapeia a largura da imagem para 1 "unidade AR".
    // Para que a largura física desejada (p.ex. 2m) seja aplicada, precisamos aumentar
    // o número de "unidades AR" que o modelo ocupa: desired/A4_width.
    // Depois dividimos pelo tamanho atual do modelo em unidades para normalizar.
    const scaleFactor = (DESIRED_BASE_WIDTH_M / A4_WIDTH_METERS) / modelWidthUnits;

    // Comentário de cálculo (exemplo numérico, caso o modelo tenha width = 1 unidade):
    // A4_WIDTH_METERS = 0.210 m
    // DESIRED_BASE_WIDTH_M = 2.0 m
    // 2.0 / 0.210 = 200/21 ≈ 9.5238095238
    // se modelWidthUnits = 1 => scaleFactor ≈ 9.5238095238
    // (este cálculo detalhado é mostrado acima)
    console.log("modelWidthUnits (unidades do modelo) =", modelWidthUnits);
    console.log("scaleFactor calculado =", scaleFactor);

    // Aplicar escala uniforme
    model.scale.setScalar(scaleFactor);

    // Inicialmente ocultamos o modelo até o alvo ser encontrado
    model.visible = false;

    // Adiciona o modelo ao grupo do anchor (fará com que o modelo siga a imagem)
    anchor.group.add(model);

    // Mostrar/ocultar quando o alvo é detectado/perdido
    anchor.onTargetFound = () => {
      model.visible = true;
      console.log("Alvo detectado → modelo mostrado");
    };
    anchor.onTargetLost = () => {
      model.visible = false;
      console.log("Alvo perdido → modelo escondido");
    };

  }, undefined, (err) => {
    console.error("Erro ao carregar cenario.glb:", err);
  });

  // Start MindAR
  try {
    await mindarThree.start(); // pede permissão de câmera no navegador
  } catch (err) {
    console.error("Erro ao iniciar MindAR (verifique permissões):", err);
    return;
  }

  // Render loop
  renderer.setAnimationLoop(() => {
    renderer.render(scene, camera);
  });

  // Ajuste quando redimensionar tela
  window.addEventListener("resize", () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
