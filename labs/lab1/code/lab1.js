"use strict";

var gl;
var rotationLoc;
var angle = 0;
var indices = [];

// The cube's 8 corners.
var corners = [
    vec3(-0.5, -0.5,  0.5),  vec3(-0.5,  0.5,  0.5),
    vec3( 0.5,  0.5,  0.5),  vec3( 0.5, -0.5,  0.5),
    vec3(-0.5, -0.5, -0.5),  vec3(-0.5,  0.5, -0.5),
    vec3( 0.5,  0.5, -0.5),  vec3( 0.5, -0.5, -0.5)
];

// The position of a point decides its color: x controls red, y controls green, z controls blue.
// Color = position + 0.5, because the position goes from -0.5 to 0.5 but a color goes from 0 to 1.
var cornerColors = [
    vec3(0, 0, 1), vec3(0, 1, 1), vec3(1, 1, 1), vec3(1, 0, 1),
    vec3(0, 0, 0), vec3(0, 1, 0), vec3(1, 1, 0), vec3(1, 0, 0)
];

// Draws one frame. It has to run over and over for the cube to look like it is spinning,
// because the framebuffer is only pixels and does not remember any cube.
function render(){
    // setTimeout, without it the speed depends on the screen,
    setTimeout(function(){

    angle += 1;

    var rotation = mult(rotateX(36), rotateY(angle));
    // The rotation is a uniform: the whole cube turns the same way, thus every point uses the same matrix.
    gl.uniformMatrix4fv(rotationLoc, false,flatten(rotation));

    // Clear both color and depth, otherwise the previous frame and its distances are still there
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_BYTE,0);
    requestAnimationFrame(render)

    },20);
}

// Runs only when the page has loaded, otherwise the canvas and the shader code do not exist yet
window.onload = function init() {
    var canvas = document.getElementById("gl-canvas");

    // gl is the connection to the GPU. Only JavaScript can talk to the GPU, and it does so through gl.
    gl = canvas.getContext("webgl");

    // The shader code is written in index.html, but the GPU cannot read index.html.
    var vertexRotationCode = document.getElementById("vertex-rotation").text;
    var pixelColorsCode = document.getElementById("pixel-colors").text;

    // The shader is sent as text because every graphics card has its own machine code.
    var vertexRotation = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vertexRotation, vertexRotationCode);
    gl.compileShader(vertexRotation);

    var pixelColors = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(pixelColors, pixelColorsCode);
    gl.compileShader(pixelColors);

    // The two shaders are two halves of the same job: the first decides WHERE a point ends up,
    // the second decides WHICH COLOR a pixel gets. The second needs fColor from the first,
    // so they have to be put together and linked into one program.
    var combineProgram = gl.createProgram();

    gl.attachShader(combineProgram, vertexRotation);
    gl.attachShader(combineProgram, pixelColors);
    gl.linkProgram(combineProgram);
    gl.useProgram( combineProgram );

    // The GPU does not know what a cube is, it can only draw triangles.
    // A face is a square (4 corners) = 2 triangles = 6 points. Hence a-b-c and a-c-d.
    // The corners are given in order around the face, otherwise the triangles cross and leave a hole.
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

    // The index list goes to the GPU. Every corner is shared by 3 faces, but with indices each corner is sent once:
    // 8 corners x 3 numbers = 24 numbers instead of 36 points x 3 numbers = 108 numbers.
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

    // render() needs to know where to send the rotation every frame
    rotationLoc = gl.getUniformLocation(combineProgram,"rotation");
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(0.0,0.0,0.0,1);
    // The front and back faces land on the same pixels. Without the depth test the one drawn last wins,
    // even if it is further away. With the depth test the closest one wins.
    gl.enable(gl.DEPTH_TEST);
    render();

};
