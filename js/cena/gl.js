// O mínimo de WebGL 2 de que a cena precisa: compilar, montar malha de torno, criar textura.

export function programa(gl, vertice, fragmento) {
  const p = gl.createProgram();
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, vertice], [gl.FRAGMENT_SHADER, fragmento]]) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${fonte}`);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  ['aP', 'aN', 'aT'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const { name, type } = gl.getActiveUniform(p, i);
    const onde = gl.getUniformLocation(p, name);
    const m = { [gl.FLOAT]: 'uniform1f', [gl.FLOAT_VEC2]: 'uniform2f', [gl.FLOAT_VEC3]: 'uniform3f', [gl.FLOAT_VEC4]: 'uniform4f' }[type] ?? 'uniform1i';
    u[name] = (...v) => gl[m](onde, ...v.flat());
  }
  return { usar: (valores) => { gl.useProgram(p); for (const n in valores) if (n in u && valores[n] !== undefined) u[n](valores[n]); } };
}

/** Guarda uma malha na placa. `v` intercala posição (3), normal (3) e pano (2). */
export function malha(gl, v, indices) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  [[3, 0], [3, 12], [2, 24]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { desenhar: () => { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0); } };
}

/** Gira um contorno [raio, altura] em volta do eixo. O pano vai de 0 a 1 na volta e leva a altura em y. */
export function torno(gl, contorno, voltas = 96) {
  const v = [], ind = [], n = contorno.length;
  const normais = contorno.map((_, i) => {
    const a = contorno[Math.max(0, i - 1)], b = contorno[Math.min(n - 1, i + 1)];
    const x = b[1] - a[1], y = a[0] - b[0], m = Math.hypot(x, y) || 1;
    return [x / m, y / m];
  });
  for (let j = 0; j <= voltas; j++) {
    const t = j / voltas, s = Math.sin(t * Math.PI * 2), c = Math.cos(t * Math.PI * 2);
    contorno.forEach(([r, y], i) => v.push(r * s, y, r * c, normais[i][0] * s, normais[i][1], normais[i][0] * c, t, y));
  }
  for (let j = 0; j < voltas; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + n;
    ind.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return malha(gl, v, ind);
}

export function textura(gl, repete = false) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repete ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return t;
}
