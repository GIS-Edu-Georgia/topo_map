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
    $("qr_coords").textContent = "სიმაღლე ≈ " + Math.round(p.z) + " მ · X " + Math.round(p.x) + " · Y " + Math.round(p.y);
    $("qr_layername").textContent = obj.userData.layerId == CONTOURS ? "ჰორიზონტალი" : "რელიეფი";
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
    $("levelValue").textContent = level + " მ";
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
