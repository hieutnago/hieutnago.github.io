// The dust and the surface use the same WebGL context, axis, scale and color palette.
function createStardust(gl, make, quad, quadPosition) {
  const points = gl.createProgram();
  gl.attachShader(
    points,
    make(
      gl.VERTEX_SHADER,
      `
    precision highp float;
    attribute vec4 grain;
    uniform vec2 frame;
    uniform vec3 axis;
    uniform vec2 pulse;
    uniform vec3 gas;
    uniform vec3 light;
    uniform float dotSize;
    varying vec4 color;
    mat2 rotate(float angle){
      float c=cos(angle),s=sin(angle);
      return mat2(c,s,-s,c);
    }
    void main(){
      float t=axis.x, tilt=axis.y, turn=axis.z;
      float a=grain.x*6.2831853;
      float h=2.*grain.y-1.;
      float r=sqrt(max(.0,1.-h*h));
      float ring=step(.58,grain.w);
      float movement=mix(turn,t*(.19+.1*grain.z),ring);
      float phase=a+movement;
      float radius=mix(r,1.18+grain.y*1.07,ring);
      vec3 home=vec3(cos(phase)*radius,mix(h,.018*sin(phase*4.+grain.z*32.),ring),sin(phase)*radius);
      home.yz=rotate(tilt)*home.yz;
      float energy=pulse.x;
      // Particles peel off at different times. Curved streamlines gather them back into the rings.
      float release=smoothstep(.0,.88,energy*(1.24-.34*grain.z));
      vec3 p=home;
      float arm=floor(grain.x*5.)*1.256637;
      float bend=pulse.y+arm+grain.y*3.7+grain.z*.38;
      float spread=.38+grain.y*1.68+.38*grain.z;
      vec3 galaxy=vec3(cos(bend)*spread,sin(bend)*spread,(grain.z-.5)*.55);
      galaxy.yz=rotate(.98+.13*cos(t))*galaxy.yz;
      p.xy=rotate(energy*(1.6+grain.z*.68))*p.xy;
      p*=1.+release*(.16+grain.z);
      p=mix(p,galaxy,release*.95);
      p.xy=rotate(-.30)*p.xy;
      float depth=1./(1.-release*p.z*.19);
      vec2 xy=p.xy*frame*depth;
      gl_Position=vec4(xy,0.,1.);
      float giant=pow(grain.z,10.);
      float flicker=.62+.38*sin(t*4.+grain.x*1247.);
      float fade=1.-smoothstep(.78,1.,max(abs(xy.x),abs(xy.y)));
      float ambient=ring*step(.84,grain.z)*smoothstep(-.3,.25,home.z);
      float opacity=max(ambient*.36,smoothstep(.01,.38,energy)*(.4+.5*grain.z));
      float hot=smoothstep(.68,1.,grain.z);
      vec3 tint=mix(gas,light,grain.y*.52+hot*.43);
      tint=mix(tint,vec3(1.,.66,.26),.8*step(.91,grain.w));
      color=vec4(tint*(1.+.48*hot),opacity*fade*(.6+.4*flicker));
      gl_PointSize=dotSize*depth*(1.6+3.*grain.z+giant*7.)*(.65+.55*energy);
    }
  `,
    ),
  );
  gl.attachShader(
    points,
    make(
      gl.FRAGMENT_SHADER,
      `
    precision mediump float;
    varying vec4 color;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float r2=dot(p,p);
      gl_FragColor=vec4(color.rgb,color.a*(exp(-r2*16.)+.29*exp(-r2*4.)));
    }
  `,
    ),
  );
  gl.linkProgram(points);
  if (!gl.getProgramParameter(points, gl.LINK_STATUS)) return null;
  const count = matchMedia("(max-width:760px)").matches ? 10500 : 24000;
  const random = new Float32Array(count * 4);
  for (let i = 0; i < random.length; i++) random[i] = Math.random();
  const particles = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, particles);
  gl.bufferData(gl.ARRAY_BUFFER, random, gl.STATIC_DRAW);
  const attr = gl.getAttribLocation(points, "grain");
  const u = {};
  for (const key of ["frame", "axis", "pulse", "gas", "light", "dotSize"])
    u[key] = gl.getUniformLocation(points, key);
  const surface = gl.getParameter(gl.CURRENT_PROGRAM);
  return (w, h, d, zoom, time, pitch, yaw, color, pulse) => {
    const unit = 2 * zoom * Math.min(w / 4.9, h / 3.25);
    gl.useProgram(points);
    gl.bindBuffer(gl.ARRAY_BUFFER, particles);
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 4, gl.FLOAT, false, 0, 0);
    gl.uniform2f(u.frame, unit / w, unit / h);
    gl.uniform3f(u.axis, time, pitch + 0.075 * Math.sin(time * 0.48), yaw);
    gl.uniform2f(u.pulse, pulse.energy, pulse.twist);
    gl.uniform3f(u.gas, color[3], color[4], color[5]);
    gl.uniform3f(u.light, color[6], color[7], color[8]);
    gl.uniform1f(u.dotSize, d * Math.min(1.15, 0.48 + w / d / 1250));
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, pulse.energy > 0.001 ? count : Math.floor(count * 0.2));
    gl.disable(gl.BLEND);
    gl.disableVertexAttribArray(attr);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.vertexAttribPointer(quadPosition, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(quadPosition);
    gl.useProgram(surface);
  };
}
