import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import TWEEN from '@tweenjs/tween.js';

// Scene
const scene = new THREE.Scene();

// Camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 5;

// Renderer
const renderer = new THREE.WebGLRenderer({ alpha: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Room
const roomGeometry = new THREE.BoxGeometry(10, 10, 10);
const roomMaterial = new THREE.MeshBasicMaterial({
    color: 0x808080,
    side: THREE.BackSide
});
const room = new THREE.Mesh(roomGeometry, roomMaterial);
scene.add(room);

// Create wireframe using Line2 for thicker lines
const wireframeGeometry = new THREE.BoxGeometry(10.2, 10.2, 10.2);
const edges = new THREE.EdgesGeometry(wireframeGeometry);

// Create LineSegmentsGeometry from edges
const lineSegmentsGeometry = new LineSegmentsGeometry();
lineSegmentsGeometry.setPositions(edges.attributes.position.array);

// Create LineMaterial with thicker lines
const lineMaterial = new LineMaterial({
    color: 0xffffff,
    linewidth: 2, // 设置更粗的线宽
    depthTest: false, // 禁用深度测试以确保边线可见
    transparent: true,
    opacity: 1
});

// 设置分辨率以正确显示线条宽度
lineMaterial.resolution.set(window.innerWidth, window.innerHeight);

// Create Line2 with the geometry and material
const line = new Line2(lineSegmentsGeometry, lineMaterial);
line.computeLineDistances(); // Required for dashed lines, but good practice for Line2
line.renderOrder = 1; // 确保最后渲染
scene.add(line);

// 添加调试信息
console.log('边线对象已创建:', line);
console.log('边线材质设置:', lineMaterial);
console.log('边线几何体顶点数:', edges.attributes.position.count);

// Load texture and create sprites to display it
const textureLoader = new THREE.TextureLoader();
const texture = textureLoader.load('assets/t_1.jpg', undefined, undefined, (err) => {
    console.error('贴图加载失败:', err);
});

// 适当降低分辨率并进行裁剪
texture.generateMipmaps = true;
texture.minFilter = THREE.LinearMipmapLinearFilter;
texture.magFilter = THREE.LinearFilter;

// 创建七个精灵对象来显示贴图
const spriteMaterial = new THREE.SpriteMaterial({
    map: texture,
    transparent: true
});

// 精灵对象数组
const sprites = [];
// 最终位置数组
const finalPositions = [];

// 球体半径
const radius = 2;

// 创建七个精灵并放置在球体表面上
for (let i = 0; i < 7; i++) {
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.scale.set(1, 1); // 调整大小
    
    // 计算精灵在球体表面上的位置
    // 使用球面坐标来均匀分布精灵
    const phi = Math.acos(-1 + (2 * i) / 6);
    const theta = Math.sqrt(6 * Math.PI) * phi;
    
    // 转换为笛卡尔坐标
    const x = radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.sin(phi) * Math.sin(theta);
    const z = radius * Math.cos(phi);
    
    // 保存最终位置
    finalPositions.push(new THREE.Vector3(x, y, z));
    
    // 初始位置都在中心点
    sprite.position.set(0, 0, 0);
    
    scene.add(sprite);
    sprites.push(sprite);
}

// 创建动画
function createAnimation() {
    for (let i = 0; i < 7; i++) {
        const sprite = sprites[i];
        const finalPos = finalPositions[i];
        
        // 创建 tween 动画
        new TWEEN.Tween(sprite.position)
            .to({ x: finalPos.x, y: finalPos.y, z: finalPos.z }, 2000) // 2秒动画
            .easing(TWEEN.Easing.Quadratic.InOut) // ease-in-out 缓动
            .delay(i * 100) // 每个精灵延迟100毫秒开始动画
            .start();
    }
}

// 在下一帧开始动画
setTimeout(createAnimation, 100);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// Animation Loop
function animate() {
	requestAnimationFrame(animate);
	controls.update();
    TWEEN.update(); // 更新 tween 动画
	renderer.render(scene, camera);
}

animate();

// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    
    // 更新线条材质的分辨率
    lineMaterial.resolution.set(window.innerWidth, window.innerHeight);
});