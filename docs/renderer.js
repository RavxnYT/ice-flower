import * as geometry from './geometry.js';
import {frame, pieces} from './motion.js';
import {lettering} from './lettering.js';
import * as stage from './shaders.js';
import * as material from './materials.js';

function program(gl, name, vertex, fragment) {
  const handle=gl.createProgram();
  for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,`#version 300 es
precision highp float;
precision highp int;
${src}`);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
      throw new Error(name+' shader: '+gl.getShaderInfoLog(shader));
    }
    gl.attachShader(handle,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle,gl.LINK_STATUS)) throw new Error(name+': '+gl.getProgramInfoLog(handle));
  const slots=[];
  for(let i=0;i<gl.getProgramParameter(handle,gl.ACTIVE_UNIFORMS);i++){
    const {name,type}=gl.getActiveUniform(handle,i);
    const key=name.replace('[0]','');
    const location=gl.getUniformLocation(handle,name);
    const setters={
      [gl.FLOAT]:gl.uniform1f,[gl.FLOAT_VEC2]:gl.uniform2fv,[gl.FLOAT_VEC3]:gl.uniform3fv,
      [gl.FLOAT_VEC4]:gl.uniform4fv,[gl.SAMPLER_2D]:gl.uniform1i
    };
    const send=type===gl.FLOAT_MAT3 ? gl.uniformMatrix3fv.bind(gl,location,false)
                                     : setters[type].bind(gl,location);
    slots.push({key,send});
  }
  return values=>{
    gl.useProgram(handle);
    for (const slot of slots) slot.send(values[slot.key]);
  };
}

function array(gl,data,sizes,instances) {
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  let instanceBuffer;
  function bind(values,layout,first,divisor) {
    const stride=layout.reduce((a,b)=>a+b);
    const buffer=gl.createBuffer();
    if(divisor) instanceBuffer=buffer;
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,values instanceof Float32Array ? values : new Float32Array(values),
                  divisor ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    let offset=0;
    layout.forEach((size,i)=>{
      gl.enableVertexAttribArray(i+first);
      gl.vertexAttribPointer(i+first,size,gl.FLOAT,false,4*stride,4*offset);
      gl.vertexAttribDivisor(i+first,divisor);
      offset+=size;
    });
    return values.length/stride;
  }
  const count=bind(data,sizes,0,0);
  const copies=instances ? bind(instances,[4,4],5,1) : 1;
  gl.bindVertexArray(null);
  return {vao,count,copies,instanceBuffer};
}

function target(gl,w,h,format,depth=false) {
  const tex=gl.createTexture(), fb=gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h);
  for(const prop of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D,prop,gl.LINEAR);
  for(const prop of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D,prop,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  let rb;
  if(depth) {
    rb=gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
  }
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
    throw new Error('Unable to allocate the ice framebuffer');
  return {w,h,fb,tex,dispose(){
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tex);
    if(rb) gl.deleteRenderbuffer(rb);
  }};
}

export class Scene {
  constructor(gl) {
    this.gl=gl;
    this.format=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')
      ? gl.RGBA16F : gl.RGBA8;
    const make=(name,v,f)=>program(gl,name,v,f);
    this.programs={
      world:make('world',material.quad,material.world),
      gem:make('crystal',stage.crystal,stage.crystalFragment),
      petals:make('petals',stage.petals,material.ice),
      grains:make('grains',stage.grains,stage.dotFragment),
      frost:make('frost',stage.frost,stage.dotFragment),
      letters:make('letters',stage.letters,stage.dotFragment),
      snow:make('snow',stage.snow,stage.snowFragment),
      down:make('downsample',material.quad,material.down),
      up:make('blur',material.quad,material.up),
      final:make('tone map',material.quad,material.final)
    };
    const {mesh,small,parts}=geometry.flower(), crystal=geometry.crystal();
    this.parts=parts;
    this.planes=crystal.planes;
    const field=new Float32Array(geometry.field()), grains=geometry.grains(mesh,crystal.mesh,55000);
    this.plants=field;
    this.visible=new Float32Array(field.length);
    this.flower=array(gl,mesh,[3,3,3,2,4]);
    this.field=array(gl,small,[3,3,3,2,4],field);
    this.gem=array(gl,crystal.mesh,[3,3,1]);
    this.grains=array(gl,grains,[4,4,4]);
    this.dust=array(gl,grains.subarray(0,490*12),[4,4,4],field);
    this.frost=array(gl,geometry.frost(),[4]);
    this.letters=array(gl,lettering(),[4]);
    this.snow=array(gl,geometry.snow(),[4,4]);
    // Unbound instance attributes for the single, central flower.
    gl.vertexAttrib4f(5,0,0,1,0);
    gl.vertexAttrib4f(6,0,0,0,0);
    this.targets=[];
  }

  resize(width,height) {
    const gl=this.gl;
    if(gl.canvas.width===width && gl.canvas.height===height && this.targets.length) return;
    gl.canvas.width=width;
    gl.canvas.height=height;
    for(const t of this.targets) t.dispose();
    this.targets=[];
    const make=(scale,depth=false)=>{
      const t=target(gl,Math.max(1,Math.floor(width*scale)),Math.max(1,Math.floor(height*scale)),this.format,depth);
      this.targets.push(t);
      return t;
    };
    this.scene=make(1,true);
    this.world=make(.66);
    this.mip=Array.from({length:6},(_,i)=>make(1/2**(i+1)));
    this.blur=Array.from({length:5},(_,i)=>make(1/2**(i+1)));
    this.screen={fb:null,w:width,h:height};
  }

  bind(dst) {
    const gl=this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);
    gl.viewport(0,0,dst.w,dst.h);
  }

  draw(mesh,mode) {
    const gl=this.gl;
    gl.bindVertexArray(mesh.vao);
    gl.drawArraysInstanced(mode,0,mesh.count,mesh.copies);
  }

  // Cull whole flowers before submitting their petals, reflections and grains.
  selectField({T,EYE,CU,CW_,TF,ASP}) {
    const gl=this.gl, f=this.plants;
    let end=0;
    for(let i=0;i<f.length;i+=8){
      if(T<f[i+4] || T>f[i+5]+5.2) continue;
      const x=f[i]-EYE[0], z=f[i+1]-EYE[2];
      const depth=x*CW_[0]-EYE[1]*CW_[1]+z*CW_[2];
      const margin=1.6*f[i+2]+Math.max(0,T-f[i+5])*.25;
      if(depth+margin<.5 || Math.abs(x*CU[0]+z*CU[2])>depth*TF*ASP+margin) continue;
      this.visible.set(f.subarray(i,i+8),end);
      end+=8;
    }
    for(const mesh of [this.field,this.dust]){
      mesh.copies=end/8;
      if(!end) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.instanceBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,this.visible,0,end);
    }
  }

  finish() {
    // Dual-filter bloom, then tone map directly onto the canvas.
    const gl=this.gl, p=this.programs;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    let src=this.scene;
    const pass=(dst,second)=>{
      this.bind(dst);
      if(second) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D,second.tex);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,src.tex);
      gl.drawArrays(gl.TRIANGLES,0,3);
      src=dst;
    };
    p.down({S:0});
    for(const image of this.mip) pass(image);
    p.up({S:0,B:1,K:.62});
    for(let i=4;i>=0;i--) pass(this.blur[i],this.mip[i]);
    p.final({S:0,B:1});
    const glow=src;
    src=this.scene;
    pass(this.screen,glow);
  }

  render(t) {
    const gl=this.gl, p=this.programs, state=frame(t,this.parts,this.scene.w,this.scene.h);
    const reflected=state.MIR;
    state.MIR=0;
    if(t>4 && t<16) this.selectField(state);
    this.bind(this.world);
    gl.bindVertexArray(null);
    p.world(state);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.scene.fb);
    gl.blitFramebuffer(0,0,this.world.w,this.world.h,0,0,this.scene.w,this.scene.h,gl.COLOR_BUFFER_BIT,gl.LINEAR);
    this.bind(this.scene);
    gl.enable(gl.BLEND);

    if (t<1.75 || t>14.15) {
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      const gem=pieces(state);
      for(const MIR of [.29,0]) for (const shard of gem) {
        p.gem({...state,...shard,planes:this.planes,MIR});
        this.draw(this.gem,gl.TRIANGLES);
      }
      gl.disable(gl.DEPTH_TEST);
    }
    if(state.REACH>0) {
      gl.blendFunc(gl.ONE,gl.ONE);
      p.frost({...state,GLOW:.75+1.6*Math.exp(-(t-.36)/.16)});
      this.draw(this.frost,gl.POINTS);
    }
    if(t>.72 && t<12.9) {
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      for (const MIR of [reflected*1.15,0]) {
        p.petals({...state,MIR});
        if(t>4) this.draw(this.field,gl.TRIANGLES);
        if(t<12.1) {
          // Sort translucent parts separately for the camera and its reflection.
          const dir=state.CW_.slice();
          if(MIR) dir[1]*=-1;
          const sorted=this.parts.slice().sort((a,b)=>geometry.dot(b.center,dir)-geometry.dot(a.center,dir));
          gl.bindVertexArray(this.flower.vao);
          for(const part of sorted) gl.drawArrays(gl.TRIANGLES,part.first,part.count);
        }
      }
    }

    gl.blendFunc(gl.ONE,gl.ONE);
    if (t<1.6 || t>9.67) {
      for (const MIR of [reflected,0]) {
        p.grains({...state,MIR,ENERGY:.27});
        this.draw(this.grains,gl.POINTS);
      }
    }
    if(t>9.2 && t<16.) {
      p.grains({...state,ENERGY:1.1});
      this.draw(this.dust,gl.POINTS);
    }
    if(state.WRITE>0 && state.MELT<1) {
      p.letters({...state,WARM:.65*state.WARM});
      this.draw(this.letters,gl.POINTS);
    }
    p.snow(state);
    this.draw(this.snow,gl.POINTS);
    this.finish();
  }
}
