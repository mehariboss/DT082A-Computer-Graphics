"use strict";

var gl;
var rotationLoc;
var angle = 0;
var indices = [];
var N = 16;


var corners = [
    vec3(-0.5, -0.5,  0.5),  vec3(-0.5,  0.5,  0.5),
    vec3( 0.5,  0.5,  0.5),  vec3( 0.5, -0.5,  0.5),
    vec3(-0.5, -0.5, -0.5),  vec3(-0.5,  0.5, -0.5),
    vec3( 0.5,  0.5, -0.5),  vec3( 0.5, -0.5, -0.5)
];

var cornerColors = [
    vec3(0, 0, 1), vec3(0, 1, 1), vec3(1, 1, 1), vec3(1, 0, 1),
    vec3(0, 0, 0), vec3(0, 1, 0), vec3(1, 1, 0), vec3(1, 0, 0)
];

function render(){
    setTimeout(function(){
    angle += 1;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var x = -0.75;
    var y = 0.75;

    for (var i = 0; i < N; i++){ 
        var rotation = mult(rotateX(36), rotateY(angle + i *20));
        var model = mult(translate(x, y, 0), mult(scalem(0.25, 0.25, 0.25), rotation));
        gl.uniformMatrix4fv(rotationLoc, false,flatten(model));
        gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_BYTE, 0);
        x = x + 0.5;
        if (x > 0.75){
            x = -0.75;
            y = y - 0.5;
        }
    }
    requestAnimationFrame(render);
    
    },20);
}

window.onload = function init() {
    var canvas = document.getElementById("gl-canvas");

    gl = canvas.getContext("webgl");

    var vertexRotationCode = document.getElementById("vertex-rotation").text;
    var pixelColorsCode = document.getElementById("pixel-colors").text;

    var vertexRotation = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vertexRotation, vertexRotationCode);
    gl.compileShader(vertexRotation);

    var pixelColors = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(pixelColors, pixelColorsCode);
    gl.compileShader(pixelColors);

    var combineProgram = gl.createProgram();
    gl.attachShader(combineProgram, vertexRotation);
    gl.attachShader(combineProgram, pixelColors);
    gl.linkProgram(combineProgram);
    gl.useProgram(combineProgram);

    function quadCorner(a,b,c,d){
    var order = [a,b,c,a,c,d];
    for(var i = 0; i < 6; i++){
        var k = order[i];
        indices.push(k);
    }
    }
    quadCorner(4, 7, 6, 5);
    quadCorner(1, 0, 3, 2);
    quadCorner(2, 3, 7, 6);
    quadCorner(5, 4, 0, 1);
    quadCorner(6, 5, 1, 2);
    quadCorner(3, 0, 4, 7);


        var indexBuffer = gl.createBuffer();

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(indices),gl.STATIC_DRAW);

    // corners lives in the computer's RAM, but shaders run on the GPU and can only read the GPU's own memory.
    // So the corners are copied to a buffer on the GPU, once. After that it can draw as many times as it wants.
    var bufferId = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufferId);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(corners),gl.STATIC_DRAW);

    // Having the data on the GPU does not mean the shader uses it, so this is the hard-coded link: this buffer -> vPosition.
    // 3 = three numbers per point (x, y, z).
    var vPosition = gl.getAttribLocation(combineProgram, "vPosition");
    gl.vertexAttribPointer(vPosition,3,gl.FLOAT,false,0,0);
    gl.enableVertexAttribArray(vPosition);

    // Same thing for the colors: without the color buffer there are no colors on the GPU
    var colorBufferId = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colorBufferId);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(cornerColors), gl.STATIC_DRAW);

    // Without the link nobody reads them and the cube turns black.
    // Only the corner colors are sent. The GPU computes all the blended colors between the corners itself (interpolation).
    var vColor = gl.getAttribLocation(combineProgram, "vColor");
    gl.vertexAttribPointer(vColor,3,gl.FLOAT,false,0,0);
    gl.enableVertexAttribArray(vColor);

    rotationLoc = gl.getUniformLocation(combineProgram, "rotation");
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.0, 0.0, 0.0, 1);
    gl.enable(gl.DEPTH_TEST);
    document.getElementById("slider").oninput = function(event){
    N = Number(event.target.value);
    };
    render();
}