// The lesson controls. The 3D scene itself is the QGIS export in data/ shown by Qgis2threejs.js.
(function () {
  "use strict";
  var MIN = 1499, MAX = 2325;            // lowest and highest point of the model, metres
  var BASE = 23.5;                       // bottom of the block in scene units; exaggeration grows upwards from here
  var DEM = 1, CONTOURS = 0;             // layer ids in data/index/scene.json
  var RAMP = [[0, [46, 125, 50]], [0.25, [156, 190, 80]], [0.5, [233, 210, 120]], [0.75, [166, 110, 60]], [1, [245, 245, 245]]];
  var $ = function (id) { return document.getElementById(id); };
  var app = Q3D.application;
  var factor = 1, plane = null, mapTexture = null, heightTexture = null;

  var TEXT = {
    ka: {title: "რელიეფის 3D მოდელი", page: "რელიეფის 3D მოდელი — რაჭა-ლეჩხუმი, 1:25 000",
      sub: "რაჭა-ლეჩხუმი · ტოპოგრაფიული რუკა 1:25 000 (K-38-51-G-b) · ტერიტორია ≈ 6 × 4.2 კმ · სიმაღლე 1499–2325 მ",
      surface: "ზედაპირი", topo: "ტოპოგრაფიული რუკა", heights: "სიმაღლის ფერები", low: "1499 მ", high: "2325 მ",
      contours: "ჰორიზონტალები", wire: "ბადე (wireframe)", exag: "ვერტიკალური გაზვიადება:", water: "წყლის დონე:", m: "მ",
      top: "ზემოდან", home: "საწყისი ხედი", spin: "ტრიალი", help: "დახმარება", tasks: "დავალებები სტუდენტს",
      task1: "დააწკაპუნე ყველაზე მაღალ წერტილზე. რა სიმაღლეა?",
      task2: "გაზარდე გაზვიადება ×3-მდე. რა ჩანს უკეთ და რა მახინჯდება?",
      task3: "ჩართე „წყლის დონე“ და ასწიე ნელა. რომელი ხეობა დაიფარება პირველი?",
      task4: "შეადარე ხშირი და მეჩხერი ჰორიზონტალები: სად არის ფერდობი ციცაბო?",
      layer: "ფენა", point: "წერტილი", attrs: "ატრიბუტები", zoom: "მიახლოება", move: "გადასვლა", orbit: "ირგვლივ ტრიალი",
      contour: "ჰორიზონტალი", relief: "რელიეფი", height: "სიმაღლე",
      controls: "მართვა", how: "როგორ გაკეთდა",
      made: "ტოპოგრაფიული რუკის ჰორიზონტალებიდან QGIS-ში აიგო სიმაღლის მოდელი (DEM) და ექსპორტირდა Qgis2threejs პლაგინით. კოორდინატები: UTM ზონა 38N, მეტრებში.",
      in1: "მარცხენა ღილაკი + გადაადგილება (თითი)", do1: "ტრიალი", in2: "გორგოლაჭი (ორი თითი)", do2: "მასშტაბი",
      in3: "მარჯვენა ღილაკი + გადაადგილება", do3: "გადაწევა", in4: "დაწკაპუნება რელიეფზე", do4: "კოორდინატები და სიმაღლე",
      in5: "ისრები", do5: "გადაწევა", in6: "Shift + ისრები", do6: "ტრიალი", in7: "Shift + S", do7: "სურათად შენახვა",
      theme: "ღია / მუქი ფონი", link: "ამ ხედის ბმული", other: "English"},
    en: {title: "3D terrain model", page: "3D terrain model — Racha-Lechkhumi, 1:25 000",
      sub: "Racha-Lechkhumi, Georgia · topographic map 1:25 000 (K-38-51-G-b) · area ≈ 6 × 4.2 km · elevation 1499–2325 m",
      surface: "Surface", topo: "Topographic map", heights: "Elevation colours", low: "1499 m", high: "2325 m",
      contours: "Contour lines", wire: "Wireframe", exag: "Vertical exaggeration:", water: "Water level:", m: "m",
      top: "Top view", home: "Reset view", spin: "Rotate", help: "Help", tasks: "Tasks for students",
      task1: "Click the highest point. What is its elevation?",
      task2: "Raise the exaggeration to ×3. What becomes clearer, and what gets distorted?",
      task3: "Turn on the water level and raise it slowly. Which valley floods first?",
      task4: "Compare dense and sparse contour lines: where is the slope steep?",
      layer: "Layer", point: "Point", attrs: "Attributes", zoom: "Zoom in", move: "Move here", orbit: "Orbit around",
      contour: "Contour line", relief: "Terrain", height: "Elevation",
      controls: "Controls", how: "How it was made",
      made: "An elevation model (DEM) was built in QGIS from the contour lines of the topographic map and exported with the Qgis2threejs plugin. Coordinates: UTM zone 38N, metres.",
      in1: "Left button + drag (one finger)", do1: "Rotate", in2: "Wheel (two fingers)", do2: "Zoom",
      in3: "Right button + drag", do3: "Pan", in4: "Click on the terrain", do4: "Coordinates and elevation",
      in5: "Arrow keys", do5: "Pan", in6: "Shift + arrows", do6: "Rotate", in7: "Shift + S", do7: "Save as image",
      theme: "Light / dark background", link: "Link to this view", other: "ქართული"}
  };
  var store = {
    get: function (key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
    set: function (key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private window */ } }
  };
  var lang = store.get("lang");
  if (!TEXT[lang]) lang = (navigator.language || "").indexOf("ka") === 0 ? "ka" : "en";
  var picked = null;                     // the last clicked point, so its popup follows the language

  function t(key) { return TEXT[lang][key]; }

  function describe() {
    if (!picked) return;
    $("qr_coords").textContent = t("height") + " ≈ " + Math.round(picked.z) + " " + t("m") + " · X " + Math.round(picked.x) + " · Y " + Math.round(picked.y);
    $("qr_layername").textContent = t(picked.contour ? "contour" : "relief");
  }

  function translate() {
    document.documentElement.lang = lang;
    document.title = t("page");
    document.querySelectorAll("[data-t]").forEach(function (el) { el.textContent = t(el.getAttribute("data-t")); });
    $("lang").textContent = t("other");
    $("theme").title = t("theme");
    $("theme").setAttribute("aria-label", t("theme"));
    $("urlbox").setAttribute("aria-label", t("link"));
    $("levelValue").textContent = $("level").value + " " + t("m");
    describe();
  }

  function theme(name) { document.documentElement.setAttribute("data-theme", name); }

  theme(store.get("theme") || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  translate();
  $("lang").addEventListener("click", function () {
    lang = lang === "ka" ? "en" : "ka";
    store.set("lang", lang);
    translate();
  });
  $("theme").addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    theme(next);
    store.set("theme", next);
  });

  Q3D.Config.northArrow.visible = true;
  Q3D.Config.northArrow.color = 0x666666;
  Q3D.Config.dem.side.bottomZ = BASE;
  Q3D.Config.viewpoint.lookAt.set(0, 0, 29);
  Q3D.Config.viewpoint.pos.set(0, -95, 105);
  if (window.matchMedia("(max-width: 600px)").matches) $("panel").open = false;

  app.init($("view"));

  function zScale() { return app.scene.userData.zScale; }
  function dem() { return app.scene.mapLayers[DEM].objectGroup.children[0]; }

  // Clicked points are reported at their true height, also while the relief is exaggerated.
  var show = app.showQueryResult;
  app.showQueryResult = function (point, obj, coords) {
    show(point, obj, coords);
    var p = app.scene.toMapCoordinates(point.x, point.y, BASE + (point.z - BASE) / factor);
    picked = {x: p.x, y: p.y, z: p.z, contour: obj.userData.layerId == CONTOURS};
    describe();
  };

  function exaggerate(value) {
    factor = value;
    [DEM, CONTOURS].forEach(function (id) {
      var group = app.scene.mapLayers[id].objectGroup;
      group.scale.z = value;
      group.position.z = BASE * (1 - value);
      group.updateMatrixWorld(true);
    });
    $("exagValue").textContent = "×" + value;
    water();
  }

  function water() {
    var level = Number($("level").value);
    $("levelValue").textContent = level + " " + t("m");
    if (!plane) {
      var size = app.scene.userData;
      plane = new THREE.Mesh(new THREE.PlaneBufferGeometry(size.width, size.height),
        new THREE.MeshLambertMaterial({color: 0x2f80ed, transparent: true, opacity: 0.55, side: THREE.DoubleSide}));
      app.scene.add(plane);
    }
    plane.visible = $("planeOn").checked;
    plane.position.z = BASE + (level * zScale() - BASE) * factor;
    plane.updateMatrixWorld();
    app.render();
  }

  function colour(t) {
    for (var i = 1; i < RAMP.length; i++) {
      if (t <= RAMP[i][0]) {
        var a = RAMP[i - 1], b = RAMP[i], k = (t - a[0]) / (b[0] - a[0]);
        return a[1].map(function (c, n) { return Math.round(c + (b[1][n] - c) * k); });
      }
    }
    return RAMP[RAMP.length - 1][1];
  }

  // Paint a picture of the heights, one pixel per grid point of the model.
  function paintHeights() {
    return fetch("./data/index/b0.bin").then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.arrayBuffer();
    }).then(function (buffer) {
      var z = new Float32Array(buffer), canvas = document.createElement("canvas");
      canvas.width = 241;
      canvas.height = 168;
      var ctx = canvas.getContext("2d"), image = ctx.createImageData(canvas.width, canvas.height);
      for (var i = 0; i < z.length; i++) {
        var c = colour(Math.min(1, Math.max(0, (z[i] - MIN) / (MAX - MIN))));
        image.data.set([c[0], c[1], c[2], 255], i * 4);
      }
      ctx.putImageData(image, 0, 0);
      var texture = new THREE.CanvasTexture(canvas);
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      return texture;
    });
  }

  function surface(kind) {
    var material = dem().material;
    if (!mapTexture) mapTexture = material.map;
    $("legend").hidden = kind !== "height";
    var apply = function (texture) {
      material.map = texture;
      material.needsUpdate = true;
      app.render();
    };
    if (kind !== "height") return apply(mapTexture);
    if (heightTexture) return apply(heightTexture);
    paintHeights().then(function (texture) {
      heightTexture = texture;
      if (document.querySelector("[name=surface]:checked").value === "height") apply(texture);
    });
  }

  function spin(on) {
    app.setRotateAnimationMode(on);
    $("spin").setAttribute("aria-pressed", on);
  }

  function connect() {
    document.querySelectorAll("[name=surface]").forEach(function (radio) {
      radio.addEventListener("change", function () { surface(radio.value); });
    });
    $("contours").addEventListener("change", function () {
      app.scene.mapLayers[CONTOURS].visible = this.checked;
      app.render();
    });
    $("wire").addEventListener("change", function () { app.setWireframeMode(this.checked); });
    $("exag").addEventListener("input", function () { exaggerate(Number(this.value)); });
    $("level").addEventListener("input", function () { $("planeOn").checked = true; water(); });
    $("planeOn").addEventListener("change", water);
    $("spin").addEventListener("click", function () { spin(!app.controls.autoRotate); });
    var look = function (position) {
      spin(false);
      app.camera.position.copy(position);
      app.controls.target.copy(Q3D.Config.viewpoint.lookAt);
      app.camera.lookAt(app.controls.target);
      app.render(true);
    };
    $("homeView").addEventListener("click", function () { look(Q3D.Config.viewpoint.pos); });
    $("topView").addEventListener("click", function () { look(new THREE.Vector3(0, -0.1, 160)); });
    $("help").addEventListener("click", app.showInfo);
    var gradient = RAMP.map(function (s) { return "rgb(" + s[1].join(",") + ") " + s[0] * 100 + "%"; });
    $("legend").querySelector("i").style.background = "linear-gradient(90deg," + gradient.join(",") + ")";
  }

  app.loadSceneFile("./data/index/scene.json", function () { app.start(); }, connect);

  window.lesson = {exaggerate: exaggerate, dem: dem};   // for checking from the browser console
})();
