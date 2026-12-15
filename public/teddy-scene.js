/* The same ellipsoid mesh forms each part of the two articulated bears. */
(() => {
  const vertexSource = `
    attribute vec3 point;
    uniform mat3 axes;
    uniform vec3 radii, center;
    uniform vec2 frame;
    varying vec3 normal, surface;
    void main() {
      surface = center + axes * (point * radii);
      normal = axes * (point / radii);
      float vertical = dot(surface, vec3(0., .975, -.222));
      float depth = dot(surface, vec3(0., .222, .975));
      gl_Position = vec4(surface.x / frame.x, (vertical - 1.53) / frame.y, -depth / 24., 1.);
    }
  `;
  const fragmentSource = `
    precision mediump float;
    uniform vec3 tint;
    uniform float shine, unlit;
    varying vec3 normal, surface;
    void main() {
      vec3 n = normalize(normal);
      vec3 light = normalize(vec3(-.5, .76, .66));
      float soft = max(0., dot(n, light));
      float rim = pow(1. - max(0., dot(n, vec3(0., .22, .98))), 3.);
      float glint = pow(max(0., dot(n, normalize(light + vec3(0., .22, .98)))), 38.);
      float texture = fract(sin(dot(floor(surface * 230.), vec3(12.9898, 46.233, 78.233))) * 4375.59);
      vec3 lit = tint * (.63 + .41 * soft + .05 * texture) + vec3(.14,.09,.1) * rim + glint * shine;
      gl_FragColor = vec4(mix(lit, tint, unlit), 1.);
    }
  `;

  const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => { const a = clamp(x); return a * a * (3 - 2 * a); };
  const mix = (a, b, t) => a + (b - a) * t;
  const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  const unit = (v) => { const length = Math.hypot(...v); return v.map((n) => n / length); };

  function sphereMesh() {
    const points = [];
    const triangles = [];
    const rows = 20;
    const columns = 28;
    for (let row = 0; row <= rows; row++) {
      const latitude = Math.PI * row / rows;
      for (let column = 0; column <= columns; column++) {
        const longitude = 2 * Math.PI * column / columns;
        points.push(Math.sin(latitude) * Math.cos(longitude), Math.cos(latitude), Math.sin(latitude) * Math.sin(longitude));
        if (row && column) {
          const a = row * (columns + 1) + column;
          const b = a - columns - 1;
          triangles.push(a, b, b - 1, a, b - 1, a - 1);
        }
      }
    }
    return { points: new Float32Array(points), triangles: new Uint16Array(triangles) };
  }

  function createRenderer(canvas) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    const { points, triangles } = sphereMesh();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    const attribute = gl.getAttribLocation(program, "point");
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
    const uniforms = Object.fromEntries(["axes", "radii", "center", "frame", "tint", "shine", "unlit"]
      .map((name) => [name, gl.getUniformLocation(program, name)]));

    return {
      begin() {
        const scale = Math.min(window.devicePixelRatio || 1, 1.5);
        const width = Math.max(1, Math.round(canvas.clientWidth * scale));
        const height = Math.max(1, Math.round(canvas.clientHeight * scale));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        const aspect = width / height;
        const halfWidth = Math.max(2.65, 2.5 * aspect);
        gl.viewport(0, 0, width, height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(uniforms.frame, halfWidth, halfWidth / aspect);
        return halfWidth;
      },
      shape(center, radii, tint, axes = identity, shine = 0, unlit = 0) {
        gl.uniform3fv(uniforms.center, center);
        gl.uniform3fv(uniforms.radii, radii);
        gl.uniform3fv(uniforms.tint, tint);
        gl.uniformMatrix3fv(uniforms.axes, false, axes);
        gl.uniform1f(uniforms.shine, shine);
        gl.uniform1f(uniforms.unlit, unlit);
        gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
      },
    };
  }

  const caramel = [0.76, 0.43, 0.25];
  const honey = [0.91, 0.61, 0.4];
  const cream = [1, 0.79, 0.58];
  const pink = [0.94, 0.45, 0.5];
  const berry = [0.77, 0.2, 0.4];
  const ink = [0.21, 0.11, 0.14];
  const glimmer = [1, 0.97, 0.9];

  function drawBear(shape, state) {
    const { x, yaw, bob, lean, stride, hug, kick, kneel, girl, face } = state;
    const fur = girl ? honey : caramel;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const rollCos = Math.cos(lean);
    const rollSin = Math.sin(lean);
    const rotate = ([px, py, pz]) => {
      const sx = c * px + s * pz;
      return [rollCos * sx - rollSin * py, rollSin * sx + rollCos * py, -s * px + c * pz];
    };
    const pivot = 1.25;
    const draw = (center, radii, tint, localAxes = identity, shine = 0) => {
      const rotated = rotate([center[0], center[1] - pivot, center[2]]);
      const axes = [0, 3, 6].flatMap((start) => rotate(localAxes.slice(start, start + 3)));
      shape([x + rotated[0], pivot + bob - .48 * kneel + rotated[1], (girl ? -.09 : .09) + rotated[2]],
        radii, tint, axes, shine);
    };
    function limb(start, end, width, tint) {
      const delta = end.map((n, i) => n - start[i]);
      const axis = unit(delta);
      const side = unit(cross(axis, Math.abs(axis[2]) > .9 ? [1, 0, 0] : [0, 0, 1]));
      draw(start.map((n, i) => (n + end[i]) / 2), [width, Math.hypot(...delta) / 2 + width * .65, width],
        tint, [...side, ...axis, ...cross(side, axis)]);
    }

    draw([0, 1.19, 0], [.61, .72, .46], fur);
    draw([0, 1.14, .345], [.43, .49, .145], cream);
    for (const side of [-1, 1]) {
      const swing = stride * side;
      const boot = [
        side * mix(.36, .47, kneel),
        mix(.26 + Math.max(0, -swing) * .28, .62, kneel) + (side === -1 ? kick * .61 : 0),
        mix(.1 + swing * .52, .48, kneel) + (side === -1 ? kick * .96 : 0),
      ];
      limb([side * .31, .85, -.01], boot, .23, fur);
      draw(boot, [.26, .23, .34], fur);
      draw([boot[0], boot[1] - .015, boot[2] + .27], [.17, .145, .085], cream);

      const paw = [side * mix(.74, .4, hug), 1.02 - swing * .19 + .48 * hug, .11 - swing * .48 + hug * .79];
      limb([side * .52, 1.57, 0], paw, .19, fur);
      draw(paw, [.21, .22, .21], fur);
      if (hug > .1) draw([paw[0], paw[1], paw[2] + .165], [.13, .13, .065], cream);

      draw([side * .57, 2.73, 0], [.3, .32, .225], fur);
      draw([side * .57, 2.75, .172], [.195, .211, .085], girl ? pink : cream);
    }
    draw([0, 2.275, .02], [.74, .68, .6], fur);
    draw([0, 2.055, .494], [.39, .265, .237], cream);
    draw([0, 2.177, .715], [.128, .078, .057], ink, identity, .19);
    for (const side of [-1, 1]) {
      const eyeX = .278 * side;
      draw([side * .49, 2.145, .465], [.138, .073, .033], pink);
      if (face === "happy") {
        for (let i = -2; i <= 2; i++) {
          draw([eyeX + i * .038, 2.358 - i * i * .012, .571 - side * i * .011], [.035, .034, .03], ink);
        }
      } else {
        const shocked = face === "surprised";
        draw([eyeX, 2.334, .565], [.067, shocked ? .104 : .082, .047], ink, identity, .28);
        draw([eyeX - .022, 2.367, .605], [.023, .027, .013], glimmer);
      }
      if (face === "grumpy") {
        limb([eyeX - .1, 2.47 - side * .06, .528], [eyeX + .1, 2.47 + side * .06, .528], .032, ink);
      }
    }
    if (face === "surprised" || face === "sorry") {
      draw([0, 1.984, .707], [.082, face === "sorry" ? .04 : .075, .026], ink);
    } else {
      for (let i = -3; i <= 3; i++) {
        draw([i * .038, 1.994 + i * i * .006, .737 - Math.abs(i) * .007], [.027, .026, .017], ink);
      }
    }

    if (girl) {
      draw([.54, 2.82, .25], [.21, .145, .075], berry, [.88, .48, 0, -.48, .88, 0, 0, 0, 1]);
      draw([.26, 2.7, .282], [.18, .125, .075], berry, [.98, -.2, 0, .2, .98, 0, 0, 0, 1]);
      draw([.405, 2.758, .31], [.084, .095, .072], pink);
    }
  }

  function staging(time, edge, yes, still) {
    const flight = still ? 1 : clamp(time / 1.08);
    const run = Math.sin(flight * 4.5 * Math.PI) * (1 - ease((flight - .82) / .18));
    const bounce = Math.abs(run) * .19;
    const contact = still ? 1 : ease((time - 1.08) / .27);
    const hit = still ? 1 : ease((time - 1.32) / .22);
    const kick = still ? 0 : ease((time - 1.05) / .27) * (1 - ease((time - 1.36) / .36));
    const settle = still ? 1 : ease((time - 1.51) / .42);
    const approach = 1 - Math.pow(1 - flight, 1.6);
    const gap = mix(edge + 1.1, yes ? .92 : 1.02, approach);
    const maleX = -gap + (yes ? .17 * contact : -.3 * hit + .13 * settle);
    const femaleX = gap - (yes ? .17 * contact : .15 * kick);
    const breath = still ? 0 : .014 * Math.sin(time * 5);
    return [
      { x: maleX, yaw: mix(.98, yes ? .48 : -.16, contact), stride: run,
        bob: bounce + breath + (yes ? .08 * contact : .18 * hit * (1 - settle)),
        lean: yes ? -.13 * contact : mix(.17 * hit, .15, settle), hug: yes ? contact : .26 * hit,
        kneel: yes ? 0 : settle, kick: 0, girl: false,
        face: yes ? "happy" : settle > .6 ? "sorry" : hit > .07 ? "surprised" : "happy" },
      { x: femaleX, yaw: mix(-.98, yes ? -.48 : -.72 - .57 * kick, contact), stride: -run,
        bob: bounce + breath + .12 * kick, lean: yes ? .13 * contact : -.21 * kick, hug: yes ? contact : .13 * kick,
        kneel: 0, kick, girl: true, face: yes ? "happy" : "grumpy" },
    ];
  }

  let renderer;
  window.renderTeddyScene = (canvas, time, yes, still) => {
    renderer ??= createRenderer(canvas);
    if (!renderer) return false;
    const width = renderer.begin();
    const actors = staging(time, width, yes, still);
    for (const actor of actors) {
      renderer.shape([actor.x, .023, 0], [.68, .025, .32], [.91,.72,.76], identity, 0, 1);
      drawBear(renderer.shape, actor);
    }
    if (yes && time > 1.1) {
      const rise = ease((time - 1.1) / .7);
      const size = .024 + .034 * rise;
      for (let i = 0; i < 24; i++) {
        const angle = i * Math.PI / 12;
        const x = 16 * Math.sin(angle) ** 3;
        const y = 13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle);
        renderer.shape([x * size * .47, 2.95 + rise * .4 + y * size * .47, .64],
          [.038, .038, .025], i % 3 ? pink : berry, identity, .16);
      }
    } else if (!yes && time >= 1.27 && time < 1.64) {
      const pop = clamp((time - 1.27) / .37);
      for (let ray = 0; ray < 5; ray++) {
        const angle = ray * Math.PI * .4;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        renderer.shape([-.37 + c * (.09 + pop * .4), .9 + s * (.09 + pop * .4), .62],
          [mix(.14, .05, pop), .035, .035], cream, [c, s, 0, -s, c, 0, 0, 0, 1], .1);
      }
    }
    return true;
  };
})();
