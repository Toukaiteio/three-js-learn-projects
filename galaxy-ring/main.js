import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import TWEEN from '@tweenjs/tween.js';


// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x333333); // 设置灰色背景

// Camera
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 0, 0.1);

// Renderer
const renderer = new THREE.WebGLRenderer({ alpha: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);





const textureLoader = new THREE.TextureLoader();

// 精灵对象数组
const sprites = [];
// 粒子数据数组，存储每个粒子的位置、速度和其他属性
const particles = [];
// DOM Elements
const detailView = document.getElementById('detail-view');
const detailContent = document.getElementById('detail-content');
const detailImage = document.getElementById('detail-image');
const loadingOverlay = document.getElementById('loading-overlay');
const prevButton = document.getElementById('prev-button');
const nextButton = document.getElementById('next-button');
const closeButton = document.getElementById('close-button');

// Raycaster for click detection
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

// Data structure to group artworks by author
const authors = {};
let currentAuthor = null;
let currentIndexInAuthor = 0;
let isFocused = false;
let dispersedParticles = []; // To store particles that have been moved


// Galaxy parameters
const parameters = {
    count: 3000, // 大幅增加粒子数量，使银河更加饱满
    radius: 5,
    branches: 4, // 改为四臂螺旋结构
    spin: 1.0, // 自旋参数
    randomness: 0.1, // 增加随机性，使银河看起来更自然
    randomnessPower: 3,
    thickness: 0.3, // 增加厚度，使银河更有立体感
    layers: 3, // 层数
    centerDensity: 0.3, // 中心密度
    edgeDensity: 0.8,   // 边缘密度
    centerRatio: 0.2,   // 中心区域占比
    depthRange: 0.8,    // 增加Z轴深度范围，使银河更有层次感
    rotationSpeed: 0.001, // 基础旋转速度
    spiralTightness: 0.15, // 降低螺旋紧密度，使螺旋臂更宽
    armWidth: 0.5, // 大幅增加螺旋臂宽度，使银河更加饱满
    centerDensity: 1.5 // 调整中心密度因子，使中心区域更加突出
};

// Helper functions for author and ID
const generateAuthor = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));
const generateId = () => Math.random().toString(36).substring(2, 10).toUpperCase();

textureLoader.load('assets/t_1.jpg', (baseTexture) => {
    baseTexture.generateMipmaps = true;
    baseTexture.minFilter = THREE.LinearMipmapLinearFilter;
    baseTexture.magFilter = THREE.LinearFilter;

    const image = baseTexture.image;
    const borderHeight = 64;
    const itemWidth = image.width;
    const itemHeight = image.height + borderHeight;

    // --- Create Texture Atlas ---
    const atlasSize = 10; // Create a 10x10 grid of textures
    const atlasCanvas = document.createElement('canvas');
    atlasCanvas.width = itemWidth * atlasSize;
    atlasCanvas.height = itemHeight * atlasSize;
    const atlasContext = atlasCanvas.getContext('2d');

    const atlasData = [];

    for (let y = 0; y < atlasSize; y++) {
        for (let x = 0; x < atlasSize; x++) {
            const offsetX = x * itemWidth;
            const offsetY = y * itemHeight;
            const author = generateAuthor();
            const id = generateId();

            atlasContext.fillStyle = 'white';
            atlasContext.fillRect(offsetX, offsetY, itemWidth, itemHeight);
            atlasContext.drawImage(image, offsetX, offsetY + borderHeight);
            atlasContext.fillStyle = 'black';
            atlasContext.font = 'bold 48px Arial';
            atlasContext.textAlign = 'center';
            atlasContext.textBaseline = 'middle';
            atlasContext.fillText(`${author} - ${id}`, offsetX + itemWidth / 2, offsetY + borderHeight / 2);

            atlasData.push({
                author,
                id,
                uvOffset: { x: x / atlasSize, y: 1.0 - (y + 1) / atlasSize }
            });
        }
    }

    const atlasTexture = new THREE.CanvasTexture(atlasCanvas);
    atlasTexture.needsUpdate = true;
    atlasTexture.repeat.set(1 / atlasSize, 1 / atlasSize);

    // Create sprites for the galaxy
    for (let i = 0; i < parameters.count; i++) {
        const atlasInfo = atlasData[Math.floor(Math.random() * atlasData.length)];

        const particleTexture = atlasTexture.clone();
        particleTexture.offset.set(atlasInfo.uvOffset.x, atlasInfo.uvOffset.y);

        const spriteMaterial = new THREE.SpriteMaterial({ map: particleTexture, transparent: true });
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.userData = { author: atlasInfo.author, id: atlasInfo.id, baseImage: image, itemHeight, itemWidth }; // Pass base image and dimensions

        // Galaxy generation logic
        const branchIndex = i % parameters.branches;
        const branchAngle = (branchIndex / parameters.branches) * Math.PI * 2;
        const distanceFactor = Math.pow(i / parameters.count, parameters.centerDensity);
        const radius = distanceFactor * parameters.radius;
        const angleOffset = distanceFactor * Math.PI * 6 * parameters.spiralTightness;
        const spiralAngle = branchAngle + angleOffset;
        const armOffset = (Math.random() - 0.5) * parameters.armWidth;
        const finalAngle = spiralAngle + armOffset;
        const gx = Math.cos(finalAngle) * radius;
        const gy = Math.sin(finalAngle) * radius;
        const gz = -Math.random() * parameters.depthRange * (0.3 + 0.7 * distanceFactor);
        const finalPosition = new THREE.Vector3(gx, gy, gz);
        const distanceFromCenter = Math.sqrt(gx * gx + gy * gy);
        const normalizedDistance = distanceFromCenter / parameters.radius;
        const scale = 0.05 * (1 - normalizedDistance * 0.5) + Math.random() * 0.03;
        const aspectRatio = itemWidth / itemHeight;
        sprite.scale.set(scale * aspectRatio, scale, scale);
        sprite.position.copy(finalPosition);

        const particle = {
            sprite: sprite,
            position: finalPosition.clone(),
            velocity: new THREE.Vector3(0, 0, 0),
            distanceFromCenter: distanceFromCenter,
            angle: Math.atan2(gy, gx)
        };
        
        if (!authors[atlasInfo.author]) {
            authors[atlasInfo.author] = [];
        }
        authors[atlasInfo.author].push(particle);

        const speedFactor = 1.0 - normalizedDistance * 0.7;
        const speed = parameters.rotationSpeed * speedFactor;
        particle.velocity.set(-Math.sin(particle.angle) * speed, Math.cos(particle.angle) * speed, 0);

        scene.add(sprite);
        sprites.push(sprite);
        particles.push(particle);
    }
    animate();
    // Hide initial loading overlay once everything is ready
    loadingOverlay.style.display = 'none';
}, undefined, (err) => { console.error('贴图加载失败:', err); });



// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.enableRotate = false; // 禁用旋转控制
controls.enableZoom = false; // 禁用缩放控制
// Initially disable controls for the animation
controls.enabled = false;

// 添加旋转速度和加速度变量
let globalRotationSpeed = parameters.rotationSpeed; // 全局旋转速度
let rotationAcceleration = 0; // 旋转加速度
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };

// 添加鼠标事件监听器
renderer.domElement.addEventListener('mousedown', onMouseDown);

renderer.domElement.addEventListener('mousemove', (event) => {
    if (isDragging) {
        const deltaX = event.clientX - previousMousePosition.x;
        const deltaY = event.clientY - previousMousePosition.y;
        
        // 获取屏幕中心点（银河中心）
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;
        
        // 计算鼠标相对于中心的位置
        const relativeX = event.clientX - centerX;
        const relativeY = event.clientY - centerY;
        
        // 计算鼠标相对于中心的角度
        const angle = Math.atan2(relativeY, relativeX);
        
        // 计算鼠标移动方向与径向的垂直分量
        // 使用叉积确定旋转方向
        const crossProduct = relativeX * deltaY - relativeY * deltaX;
        
        // 根据叉积结果确定旋转方向
        // 正值表示顺时针，负值表示逆时针
        const rotationDirection = Math.sign(crossProduct);
        
        // 计算移动距离
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        
        // 根据移动距离和方向设置加速度
        rotationAcceleration = rotationDirection * distance * 0.000005; // 降低灵敏度，使旋转更平滑
        
        previousMousePosition = { x: event.clientX, y: event.clientY };
    }
});

renderer.domElement.addEventListener('mouseup', () => {
    isDragging = false;
});

renderer.domElement.addEventListener('mouseleave', () => {
    isDragging = false;
});

// 添加滚轮缩放功能
renderer.domElement.addEventListener('wheel', (event) => {
    event.preventDefault();
    
    // 获取当前相机位置
    const currentZ = camera.position.z;
    
    // 根据滚轮方向调整相机位置
    // 向下滚动是放大（相机远离），向上滚动是缩小（相机靠近）
    const zoomSpeed = 0.1;
    const newZ = currentZ + (event.deltaY > 0 ? zoomSpeed : -zoomSpeed);
    
    // 限制缩放范围，防止相机太近或太远
    const minZ = 0.1; // 进一步调整最小距离
    const maxZ = 25; // 增加最大距离，与键盘缩放保持一致
    
    if (newZ >= minZ && newZ <= maxZ) {
        camera.position.z = newZ;
    }
});

// 添加键盘+/-缩放功能
window.addEventListener('keydown', (event) => {
    // 获取当前相机位置
    const currentZ = camera.position.z;
    
    // 设置缩放速度
    const zoomSpeed = 0.2; // 键盘缩放速度可以稍快一些
    
    // 限制缩放范围
    const minZ = 0.1; // 进一步调整最小距离
    const maxZ = 25; // 增加最大距离，允许用户看得更远
    
    // 根据按下的键调整相机位置（交换逻辑，使其更符合直觉）
    if (event.key === '+' || event.key === '=') {
        // +键：缩小（相机靠近）
        const newZ = currentZ - zoomSpeed;
        if (newZ >= minZ) {
            camera.position.z = newZ;
        }
    } else if (event.key === '-' || event.key === '_') {
        // -键：放大（相机远离）
        const newZ = currentZ + zoomSpeed;
        if (newZ <= maxZ) {
            camera.position.z = newZ;
        }
    }
});

// Create a tween for the camera animation
const cameraTween = new TWEEN.Tween(camera.position)
    .to({ z: 6 }, 3000) // Animate to z=6 over 3 seconds
    .easing(TWEEN.Easing.Quadratic.InOut) // Use a smooth easing function
    .onComplete(() => {
        // Re-enable controls after animation is complete
        controls.enabled = true;
        controls.enablePan = true; // Allow panning again if desired
    })
    .start();

// Animation Loop
function animate() {
	requestAnimationFrame(animate);
	TWEEN.update();
	
	// 更新全局旋转速度
	globalRotationSpeed += rotationAcceleration;
	
	// 添加惯性效果：当不拖拽时逐渐恢复到基础速度
	if (!isDragging && !isFocused) { // Pause rotation when focused
		// 逐渐减小加速度，实现惯性效果
		rotationAcceleration *= 0.95;
		
		// 逐渐将旋转速度恢复到基础速度
		globalRotationSpeed += (parameters.rotationSpeed - globalRotationSpeed) * 0.02;
		
		// 限制最大速度，防止旋转过快
		if (Math.abs(globalRotationSpeed) > 0.01) {
			globalRotationSpeed = globalRotationSpeed > 0 ? 0.01 : -0.01;
		}
	} else if (isFocused) {
	       globalRotationSpeed = 0; // Stop rotation immediately when focused
	       rotationAcceleration = 0;
	   }
	
	// 更新每个粒子的位置
	for (let i = 0; i < particles.length; i++) {
		const particle = particles[i];
		
		// 计算粒子到中心的向量
		const toCenter = new THREE.Vector3(-particle.position.x, -particle.position.y, -particle.position.z);
		const distance = toCenter.length();
		
		// 归一化向量
		toCenter.normalize();
		
		// 直接更新粒子角度，实现稳定的旋转
        // 根据距离中心的远近调整旋转速度（差速旋转）
        const normalizedDistance = Math.min(1.0, particle.distanceFromCenter / parameters.radius);
        const speedFactor = 1.0 - normalizedDistance * 0.7; // 内部快，外部慢
        
        // 更新粒子角度（改为减法实现顺时针旋转）
        particle.angle -= globalRotationSpeed * speedFactor;
        
        // 根据新角度重新计算位置
        const newRadius = particle.distanceFromCenter; // 保持半径不变
        const newX = Math.cos(particle.angle) * newRadius;
        const newY = Math.sin(particle.angle) * newRadius;
        
        // 更新粒子位置
        particle.position.set(newX, newY, particle.position.z);
        
        // 更新精灵位置
        particle.sprite.position.copy(particle.position);
 }
 
 renderer.render(scene, camera);
}

function onMouseDown(event) {
    if (detailView.style.display === 'flex') return;

    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(sprites);

    if (intersects.length > 0) {
        const clickedSprite = intersects[0].object;
        const userData = clickedSprite.userData;
        currentAuthor = userData.author;
        const authorWorks = authors[currentAuthor];
        currentIndexInAuthor = authorWorks.findIndex(p => p.sprite.userData.id === userData.id);
        
        focusOnParticle(authorWorks[currentIndexInAuthor], true); // This is the initial focus from a click
    } else {
        isDragging = true;
        previousMousePosition = { x: event.clientX, y: event.clientY };
    }
}

function createDetailImage(userData) {
    const { author, id, baseImage, itemHeight, itemWidth } = userData;
    const borderHeight = 64;
    const canvas = document.createElement('canvas');
    canvas.width = itemWidth;
    canvas.height = itemHeight;
    const context = canvas.getContext('2d');

    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(baseImage, 0, borderHeight);
    context.fillStyle = 'black';
    context.font = 'bold 48px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(`${author} - ${id}`, canvas.width / 2, borderHeight / 2);

    return canvas.toDataURL('image/jpeg');
}

function setDetailViewLoading(isLoading) {
    let spinner = detailContent.querySelector('.spinner');
    if (isLoading) {
        if (!spinner) {
            spinner = document.createElement('div');
            spinner.className = 'spinner';
            detailContent.prepend(spinner);
        }
        detailImage.style.display = 'none';
    } else {
        if (spinner) {
            spinner.remove();
        }
        detailImage.style.display = 'block';
    }
}

async function showDetailView(particle) {
    const userData = particle.sprite.userData;
    detailView.style.display = 'flex';
    controls.enabled = false;
    
    setDetailViewLoading(true);

    const dataUrl = await new Promise(resolve => {
        setTimeout(() => resolve(createDetailImage(userData)), 10);
    });

    detailImage.src = dataUrl;
    setDetailViewLoading(false);
}

function hideDetailView() {
    unfocus();
    detailView.style.display = 'none';
    controls.enabled = true;
}

function unfocus() {
    return new Promise((resolve) => {
        isFocused = false;
        const animations = [];
        dispersedParticles.forEach(p => {
            if (p.originalPosition) {
                const tween = new TWEEN.Tween(p.position)
                    .to(p.originalPosition, 1000)
                    .easing(TWEEN.Easing.Exponential.Out)
                    .onComplete(() => {
                        delete p.originalPosition;
                    })
                    .start();
                animations.push(tween);
            }
        });
        dispersedParticles = [];

        // Resolve the promise when all unfocus animations are complete
        if (animations.length === 0) {
            resolve();
        } else {
            // A bit of a hacky way to check for completion since TWEEN doesn't have a global "all complete" callback
            const checkCompletion = setInterval(() => {
                if (TWEEN.getAll().length <= 1) { // Assuming only the main camera tween might be running
                    clearInterval(checkCompletion);
                    resolve();
                }
            }, 100);
        }
    });
}

async function focusOnParticle(particle, isInitialFocus = false) {
    if (!isInitialFocus) {
        await unfocus();
    }
    
    isFocused = true;
    
    if (isInitialFocus) {
        showDetailView(particle);
    }

    const focusPosition = particle.position;
    const disperseRadius = 2;
    const disperseStrength = 1.5;

    particles.forEach(p => {
        if (p === particle) return;

        const distance = p.position.distanceTo(focusPosition);
        if (distance < disperseRadius) {
            if (!p.originalPosition) {
                p.originalPosition = p.position.clone();
            }

            const direction = new THREE.Vector3().subVectors(p.position, focusPosition).normalize();
            const newPosition = p.position.clone().add(direction.multiplyScalar(disperseStrength));
            
            new TWEEN.Tween(p.position)
                .to(newPosition, 1000)
                .easing(TWEEN.Easing.Exponential.Out)
                .start();
            
            dispersedParticles.push(p);
        }
    });

    new TWEEN.Tween(camera.position)
        .to({
            x: particle.position.x,
            y: particle.position.y,
            z: particle.position.z + 0.5 // Closer focus
        }, 1000)
        .easing(TWEEN.Easing.Quadratic.InOut)
        .start();

    new TWEEN.Tween(controls.target)
        .to(particle.position.clone(), 1000)
        .easing(TWEEN.Easing.Quadratic.InOut)
        .start();
}

async function navigateToArtwork(direction) {
    setDetailViewLoading(true); // Show loader immediately
    const authorWorks = authors[currentAuthor];
    currentIndexInAuthor = (currentIndexInAuthor + direction + authorWorks.length) % authorWorks.length;
    const nextParticle = authorWorks[currentIndexInAuthor];
    await focusOnParticle(nextParticle, false); // Not initial focus
    // Update the content after focus is complete
    const userData = nextParticle.sprite.userData;
    const dataUrl = await new Promise(resolve => {
        setTimeout(() => resolve(createDetailImage(userData)), 10);
    });
    detailImage.src = dataUrl;
    setDetailViewLoading(false);
}

closeButton.addEventListener('click', hideDetailView);
prevButton.addEventListener('click', () => navigateToArtwork(-1));
nextButton.addEventListener('click', () => navigateToArtwork(1));


// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});