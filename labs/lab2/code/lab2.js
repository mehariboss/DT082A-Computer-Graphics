"use strict";

var gl;
var rotationLoc;
var angle = 0;
var indices = [];
var N = 16;
var fovy = 45;
var camX = 0;
var camY = 0;
var panX = 0;
var panY = 0;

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
    setTimeout(function(){
    angle += 1;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var x = -0.75;
    var y = 0.75;

    for (var i = 0; i < N; i++){ 
        var rotation = mult(rotateX(36), rotateY(angle + i *20));
        // The model matrix places this cube in world space, so the roation is around its own center first
        // then scales it down, translates it to its grid slot.
        var model = mult(translate(x, y, 0), mult(scalem(0.25, 0.25, 0.25), rotation));
        // WebGL has no camera movement so it can only transform vertices.
        // Moving the camera one way gives the same image as moving the whole world the other way,
        // so the mouse rotation is applied to the world (rotateX/rotateY) before lookAt.
        // Vertical mouse motion (camY) tilts around the x-axis, horizontal motion (camX) around the y-axis.
        // Pan is applied last (leftmost), after lookAt, so it always slides along the screen
        // regardless of how the world has been rotated.
        var view = mult(translate(panX, panY, 0), mult(lookAt(vec3(0,0,3), vec3(0,0,0), vec3(0,1,0)),
         mult(rotateX(camY), rotateY(camX))));
        // The variable fovy changes the field of view, i.e the focal length and not the cameras position.
        var projection = perspective(fovy, 1, 0.1, 100);
        var modelview = mult(projection, mult(view, model));
        gl.uniformMatrix4fv(rotationLoc, false, flatten(modelview));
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
    gl.useProgram(combineProgram);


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
    
    rotationLoc = gl.getUniformLocation(combineProgram, "rotation");
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.0, 0.0, 0.0, 1);
    gl.enable(gl.DEPTH_TEST);
    document.getElementById("slider").oninput = function(event){
    N = Number(event.target.value);
    };
    // The limits keep fovy away from 0 and 180, where the projection would break down.
    canvas.onwheel = function(event){
        event.preventDefault();
        if (event.deltaY < 0){
            fovy = fovy + 2;
        } else {
            fovy = fovy - 2;
        }
        if (fovy < 10){
            fovy = 10;
        }
        else if (fovy > 150){
            fovy = 150;
        }
    };
    // Only the mouse movement while the left button is held updates the camera; render reads the new values each frame.
    // Shift separates pan from rotate (orbit around the cubes), so one handler covers both.
    canvas.onmousemove = function(event){
        if (event.buttons != 1){
            return;
        }
            
        if(event.shiftKey){
            panX = panX + event.movementX * 0.01;
            panY = panY - event.movementY * 0.01;
        }
        else {
            camY = camY + event.movementY * 0.5;
            camX = camX + event.movementX * 0.5;
        }
    }
    document.getElementById("reset").onclick = function(){
    camX = 0;
    camY = 0;
    panX = 0;
    panY = 0;
    fovy = 45;
};
    // render() needs to know where to send the rotation every frame

    render();
    
}