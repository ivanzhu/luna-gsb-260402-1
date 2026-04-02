import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GUI } from 'lil-gui';

// Configuration
const CONFIG = {
    particleCount: window.innerWidth < 768 ? 5000 : 15000,
    colors: [0xff0000, 0x00ff00, 0xffd700, 0xffffff],
    treeHeight: 20,
    baseRadius: 8,
    returnStrength: 0.02,
    mouseStrength: 2.0,
    interactionMode: 'repel',
    aggregationSpeed: 0.02
};

class App {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.animationStartTime = Date.now();
        this.aggregationDuration = 6000;

        this.init();
        this.createScene();
        this.animate();
        
        window.addEventListener('resize', this.onResize.bind(this));
        
        setTimeout(() => {
            const loading = document.getElementById('loading');
            if (loading) loading.style.opacity = 0;
        }, 500);
    }

    init() {
        this.scene = new THREE.Scene();
        this.createStarfieldBackground();

        this.camera = new THREE.PerspectiveCamera(60, this.width / this.height, 0.1, 1000);
        this.camera.position.set(0, 10, 30);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        this.renderer.setSize(this.width, this.height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x000000, 1);
        this.container.appendChild(this.renderer.domElement);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.autoRotate = true;
        this.controls.autoRotateSpeed = 0.5;

        this.composer = new EffectComposer(this.renderer);
        const renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(renderPass);

        const bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 1.5, 0.4, 0.85);
        bloomPass.threshold = 0.3;
        bloomPass.strength = 0.8;
        bloomPass.radius = 0.3;
        this.composer.addPass(bloomPass);

        this.bloomPass = bloomPass;
        this.createUI();
    }

    createStarfieldBackground() {
        const canvas = document.createElement('canvas');
        canvas.width = 2048;
        canvas.height = 2048;
        const ctx = canvas.getContext('2d');

        const gradient = ctx.createRadialGradient(1024, 1024, 0, 1024, 1024, 1024);
        gradient.addColorStop(0, '#0a0a20');
        gradient.addColorStop(0.5, '#050510');
        gradient.addColorStop(1, '#000000');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 2048, 2048);

        for (let i = 0; i < 300; i++) {
            const x = Math.random() * 2048;
            const y = Math.random() * 2048;
            const radius = Math.random() * 2;
            const opacity = Math.random() * 0.8 + 0.2;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
            ctx.fill();
        }

        const texture = new THREE.CanvasTexture(canvas);
        this.scene.background = texture;
    }

    createUI() {
        const gui = new GUI();
        const folder = gui.addFolder('圣诞树设置');
        
        const params = {
            bloomStrength: 0.8,
            bloomThreshold: 0.3,
            interactionForce: 2.0,
            interactionMode: '排斥',
            aggregationSpeed: 0.02,
            reset: () => {
                this.controls.reset();
            }
        };

        folder.add(params, 'bloomStrength', 0, 3).name('光晕强度').onChange(v => {
            this.bloomPass.strength = v;
        });
        folder.add(params, 'bloomThreshold', 0, 1).name('光晕阈值').onChange(v => {
            this.bloomPass.threshold = v;
        });
        folder.add(params, 'interactionForce', 0, 10).name('交互力度').onChange(v => {
            CONFIG.mouseStrength = v;
        });
        folder.add(params, 'interactionMode', ['排斥', '吸引']).name('交互模式').onChange(v => {
            CONFIG.interactionMode = v === '吸引' ? 'attract' : 'repel';
        });
        folder.add(params, 'aggregationSpeed', 0.005, 0.1).name('聚合速度').onChange(v => {
            CONFIG.aggregationSpeed = v;
            CONFIG.returnStrength = v;
        });
        folder.add(params, 'reset').name('重置视角');
        
        CONFIG.mouseStrength = params.interactionForce;
        CONFIG.interactionMode = params.interactionMode === '吸引' ? 'attract' : 'repel';
        CONFIG.aggregationSpeed = params.aggregationSpeed;
        CONFIG.returnStrength = params.aggregationSpeed;

        this.localizeGUI(gui);
    }

    localizeGUI(gui) {
        const style = document.createElement('style');
        style.textContent = `
            .lil-gui .controller:nth-child(1) .name::after,
            .lil-gui .controller:nth-child(2) .name::after,
            .lil-gui .controller:nth-child(3) .name::after,
            .lil-gui .controller:nth-child(4) .name::after,
            .lil-gui .controller:nth-child(5) .name::after,
            .lil-gui .controller:nth-child(6) .name::after {
                content: none !important;
            }
        `;
        document.head.appendChild(style);

        const replaceAllText = () => {
            const guiElement = gui.domElement;
            const walk = (node) => {
                if (node.nodeType === 3) {
                    const text = node.textContent.trim();
                    if (text === 'Controllers') {
                        node.textContent = '控制项';
                    } else if (text === 'Close') {
                        node.textContent = '关闭';
                    }
                }
                node.childNodes.forEach(walk);
            };
            walk(guiElement);
        };

        replaceAllText();

        const observer = new MutationObserver(() => {
            replaceAllText();
        });

        observer.observe(gui.domElement, { 
            childList: true, 
            subtree: true,
            characterData: true
        });
    }

    createScene() {
        this.createTree();
        this.createSnowflakes();
        this.createStar();
        this.setupInteraction();
    }

    createTree() {
        const particleCount = CONFIG.particleCount;
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const colors = [];
        const sizes = [];
        const randomStartPositions = [];

        const treeHeight = 25;
        const maxRadius = 10;
        const darkGreen = new THREE.Color(0x006400);
        const lightGreen = new THREE.Color(0x90EE90);
        const red = new THREE.Color(0xff0000);
        const gold = new THREE.Color(0xffd700);
        const white = new THREE.Color(0xffffff);

        for (let i = 0; i < particleCount; i++) {
            const h = Math.random(); 
            const angle = i * 0.1 + Math.random() * Math.PI * 2; 
            const currentRadius = maxRadius * (1 - h) + (Math.random() - 0.5) * 2; 
            
            const x = Math.cos(angle) * currentRadius * Math.sqrt(Math.random());
            const z = Math.sin(angle) * currentRadius * Math.sqrt(Math.random());
            const y = h * treeHeight - (treeHeight / 2);

            positions.push(x, y, z);

            const dirX = (Math.random() - 0.5) * 2;
            const dirY = (Math.random() - 0.5) * 2;
            const dirZ = (Math.random() - 0.5) * 2;
            const len = Math.sqrt(dirX * dirX + dirY * dirY + dirZ * dirZ);
            const dist = 15 + Math.random() * 15;
            
            randomStartPositions.push(
                x + (dirX / len) * dist,
                y + (dirY / len) * dist,
                z + (dirZ / len) * dist
            );

            const rand = Math.random();
            let color;
            let size = 0.1;

            if (rand < 0.7) {
                color = new THREE.Color().lerpColors(darkGreen, lightGreen, h);
                size = 0.15;
            } else if (rand < 0.8) {
                color = red;
                size = 0.4;
            } else if (rand < 0.9) {
                color = gold;
                size = 0.4;
            } else {
                color = white;
                size = 0.3;
            }

            colors.push(color.r, color.g, color.b);
            sizes.push(size);
        }

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(randomStartPositions, 3));
        geometry.setAttribute('initialPosition', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('velocity', new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));

        const material = new THREE.PointsMaterial({
            size: 0.2,
            vertexColors: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            transparent: true,
            opacity: 0.8,
            map: this.createCircleTexture()
        });

        this.points = new THREE.Points(geometry, material);
        this.scene.add(this.points);
    }

    createSnowflakes() {
        const snowflakeCount = window.innerWidth < 768 ? 500 : 1500;
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const velocities = [];
        const sizes = [];

        for (let i = 0; i < snowflakeCount; i++) {
            positions.push(
                (Math.random() - 0.5) * 100,
                Math.random() * 50 + 20,
                (Math.random() - 0.5) * 100
            );
            velocities.push(
                (Math.random() - 0.5) * 0.02,
                -Math.random() * 0.05 - 0.02,
                (Math.random() - 0.5) * 0.02
            );
            sizes.push(Math.random() * 0.5 + 0.2);
        }

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('velocity', new THREE.Float32BufferAttribute(velocities, 3));
        geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));

        const material = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.3,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            transparent: true,
            opacity: 0.8,
            map: this.createCircleTexture()
        });

        this.snowflakes = new THREE.Points(geometry, material);
        this.scene.add(this.snowflakes);
    }

    createStar() {
        const starGeometry = new THREE.SphereGeometry(1.5, 8, 8);
        const starMaterial = new THREE.MeshBasicMaterial({ color: 0xffd700 });
        this.star = new THREE.Mesh(starGeometry, starMaterial);
        this.star.position.set(0, CONFIG.treeHeight / 2 + 1, 0);
        this.scene.add(this.star);

        const starLight = new THREE.PointLight(0xffd700, 1.5, 50);
        starLight.position.set(0, CONFIG.treeHeight / 2 + 1, 0);
        this.scene.add(starLight);
    }

    setupInteraction() {
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2(9999, 9999);
        this.interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
        this.intersectionPoint = new THREE.Vector3();

        window.addEventListener('mousemove', this.onMouseMove.bind(this));
        window.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: false });
    }

    onMouseMove(event) {
        this.mouse.x = (event.clientX / this.width) * 2 - 1;
        this.mouse.y = -(event.clientY / this.height) * 2 + 1;
    }

    onTouchMove(event) {
        if (event.touches.length > 0) {
            this.mouse.x = (event.touches[0].clientX / this.width) * 2 - 1;
            this.mouse.y = -(event.touches[0].clientY / this.height) * 2 + 1;
        }
    }

    createCircleTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const context = canvas.getContext('2d');
        const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(0.2, 'rgba(255,255,255,0.8)');
        gradient.addColorStop(0.5, 'rgba(255,255,255,0.2)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = gradient;
        context.fillRect(0, 0, 32, 32);
        const texture = new THREE.CanvasTexture(canvas);
        return texture;
    }

    onResize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;

        this.camera.aspect = this.width / this.height;
        this.camera.updateProjectionMatrix();

        this.renderer.setSize(this.width, this.height);
        if (this.composer) this.composer.setSize(this.width, this.height);
    }

    animate() {
        requestAnimationFrame(this.animate.bind(this));
        
        const time = Date.now() * 0.001;
        
        if (this.points) {
            this.updateParticles(time);
        }
        if (this.snowflakes) {
            this.updateSnowflakes(time);
        }

        this.controls.update();
        this.composer.render();
    }

    updateParticles(time) {
        this.raycaster.setFromCamera(this.mouse, this.camera);
        this.raycaster.ray.intersectPlane(this.interactionPlane, this.intersectionPoint);

        const positions = this.points.geometry.attributes.position;
        const initials = this.points.geometry.attributes.initialPosition;
        const velocities = this.points.geometry.attributes.velocity;
        
        const count = positions.count;
        const mousePos = this.intersectionPoint;

        const returnStrength = CONFIG.returnStrength;
        const mouseStrength = CONFIG.mouseStrength;
        const damping = 0.90;
        const interactionRadius = 5.0;

        const elapsed = Date.now() - this.animationStartTime;
        const aggregationProgress = Math.min(elapsed / this.aggregationDuration, 1);
        const easeOutQuart = 1 - Math.pow(1 - aggregationProgress, 4);

        for (let i = 0; i < count; i++) {
            let px = positions.getX(i);
            let py = positions.getY(i);
            let pz = positions.getZ(i);

            const ix = initials.getX(i);
            const iy = initials.getY(i);
            const iz = initials.getZ(i);

            let vx = velocities.getX(i);
            let vy = velocities.getY(i);
            let vz = velocities.getZ(i);

            if (aggregationProgress < 1) {
                const targetX = ix;
                const targetY = iy;
                const targetZ = iz;
                const speed = CONFIG.aggregationSpeed * (0.3 + easeOutQuart * 0.7);
                vx += (targetX - px) * speed;
                vy += (targetY - py) * speed;
                vz += (targetZ - pz) * speed;
            } else {
                vx += (ix - px) * returnStrength;
                vy += (iy - py) * returnStrength;
                vz += (iz - pz) * returnStrength;
            }

            const dx = px - mousePos.x;
            const dy = py - mousePos.y;
            const dz = pz - mousePos.z;
            const distSq = dx*dx + dy*dy + dz*dz;

            if (distSq < interactionRadius * interactionRadius) {
                const dist = Math.sqrt(distSq);
                const force = (interactionRadius - dist) / interactionRadius;
                
                const dir = CONFIG.interactionMode === 'attract' ? -1 : 1;
                const fx = (dx / dist) * force * mouseStrength * dir;
                const fy = (dy / dist) * force * mouseStrength * dir;
                const fz = (dz / dist) * force * mouseStrength * dir;

                vx += fx;
                vy += fy;
                vz += fz;
            }
            
            vx += Math.sin(time * 2 + py * 0.5) * 0.002;
            vz += Math.cos(time * 1.5 + px * 0.5) * 0.002;

            vx *= damping;
            vy *= damping;
            vz *= damping;

            px += vx;
            py += vy;
            pz += vz;

            positions.setXYZ(i, px, py, pz);
            velocities.setXYZ(i, vx, vy, vz);
        }

        positions.needsUpdate = true;
        velocities.needsUpdate = true;
        
        this.points.rotation.y = time * 0.1;
    }

    updateSnowflakes(time) {
        const positions = this.snowflakes.geometry.attributes.position;
        const velocities = this.snowflakes.geometry.attributes.velocity;
        const count = positions.count;

        for (let i = 0; i < count; i++) {
            let px = positions.getX(i);
            let py = positions.getY(i);
            let pz = positions.getZ(i);

            let vx = velocities.getX(i);
            let vy = velocities.getY(i);
            let vz = velocities.getZ(i);

            px += vx + Math.sin(time + i) * 0.01;
            py += vy;
            pz += vz;

            if (py < -30) {
                py = 30;
                px = (Math.random() - 0.5) * 100;
                pz = (Math.random() - 0.5) * 100;
            }

            positions.setXYZ(i, px, py, pz);
        }

        positions.needsUpdate = true;
    }
}

new App();
