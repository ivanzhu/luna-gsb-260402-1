import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GUI } from 'lil-gui';

const CONFIG = {
    particleCount: window.innerWidth < 768 ? 5000 : 15000,
    snowParticleCount: 2000,
    colors: [0xff0000, 0x00ff00, 0xffd700, 0xffffff],
    treeHeight: 25,
    baseRadius: 10,
    mouseStrength: 2.0,
    interactionMode: 'repel',
    returnStrength: 0.02,
    aggregationProgress: 0,
    aggregationSpeed: 0.0015,
};

class App {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.width = window.innerWidth;
        this.height = window.innerHeight;

        this.init();
        this.createScene();
        this.createSnowSystem();
        this.animate();
        
        window.addEventListener('resize', this.onResize.bind(this));
        
        const loading = document.getElementById('loading');
        if (loading) loading.style.opacity = 0;
    }

    init() {
        this.scene = new THREE.Scene();
        
        const bgCanvas = document.createElement('canvas');
        bgCanvas.width = 1024;
        bgCanvas.height = 1024;
        const bgCtx = bgCanvas.getContext('2d');
        
        const bgGradient = bgCtx.createRadialGradient(512, 512, 0, 512, 512, 700);
        bgGradient.addColorStop(0, '#0a1525');
        bgGradient.addColorStop(0.4, '#07101a');
        bgGradient.addColorStop(0.7, '#040a12');
        bgGradient.addColorStop(1, '#000005');
        bgCtx.fillStyle = bgGradient;
        bgCtx.fillRect(0, 0, 1024, 1024);
        
        for (let i = 0; i < 300; i++) {
            const x = Math.random() * 1024;
            const y = Math.random() * 1024;
            const size = Math.random() * 1.5 + 0.5;
            const opacity = Math.random() * 0.6 + 0.2;
            
            bgCtx.beginPath();
            bgCtx.arc(x, y, size, 0, Math.PI * 2);
            bgCtx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
            bgCtx.fill();
        }
        
        this.scene.background = new THREE.CanvasTexture(bgCanvas);

        this.scene.fog = new THREE.FogExp2(0x07101a, 0.012);

        this.camera = new THREE.PerspectiveCamera(60, this.width / this.height, 0.1, 1000);
        this.camera.position.set(0, 10, 35);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(this.width, this.height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.container.appendChild(this.renderer.domElement);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.autoRotate = true;
        this.controls.autoRotateSpeed = 0.3;

        this.composer = new EffectComposer(this.renderer);
        const renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(renderPass);

        const bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 1.5, 0.4, 0.85);
        bloomPass.threshold = 0.2;
        bloomPass.strength = 1.2;
        bloomPass.radius = 0.5;
        this.composer.addPass(bloomPass);

        this.bloomPass = bloomPass;
        this.createUI();
    }

    createUI() {
        const gui = new GUI();
        const folder = gui.addFolder('圣诞树设置');
        
        const params = {
            bloomStrength: 1.2,
            bloomThreshold: 0.2,
            interactionForce: 2.0,
            interactionMode: '排斥',
            aggregationSpeed: 0.003,
            returnStrength: 0.02,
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
        folder.add(params, 'aggregationSpeed', 0.001, 0.01).name('聚合速度').onChange(v => {
            CONFIG.aggregationSpeed = v;
        });
        folder.add(params, 'returnStrength', 0.005, 0.05).name('复位弹性').onChange(v => {
            CONFIG.returnStrength = v;
        });
        folder.add(params, 'reset').name('重置视角');
        
        CONFIG.mouseStrength = params.interactionForce;
        CONFIG.interactionMode = params.interactionMode === '吸引' ? 'attract' : 'repel';
        CONFIG.aggregationSpeed = params.aggregationSpeed;
        CONFIG.returnStrength = params.returnStrength;
    }

    createScene() {
        const particleCount = CONFIG.particleCount;
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const initialPositions = [];
        const colors = [];
        const sizes = [];
        const aggregationDelays = [];

        const darkGreen = new THREE.Color(0x003d00);
        const lightGreen = new THREE.Color(0x7cfc00);
        const red = new THREE.Color(0xff0000);
        const gold = new THREE.Color(0xffd700);
        const white = new THREE.Color(0xffffff);

        const treeHeight = CONFIG.treeHeight;
        const maxRadius = CONFIG.baseRadius;

        for (let i = 0; i < particleCount; i++) {
            const h = Math.random(); 
            const angle = i * 0.1 + Math.random() * Math.PI * 2; 
            
            const currentRadius = maxRadius * (1 - h) + (Math.random() - 0.5) * 2; 
            
            const x = Math.cos(angle) * currentRadius * Math.sqrt(Math.random());
            const z = Math.sin(angle) * currentRadius * Math.sqrt(Math.random());
            const y = h * treeHeight - (treeHeight / 2);

            const spreadDistance = 60 + Math.random() * 40;
            const dirX = (Math.random() - 0.5) * 2 + (x > 0 ? 0.5 : -0.5);
            const dirY = (Math.random() - 0.5) * 2 + (y > 0 ? 0.5 : -0.5);
            const dirZ = (Math.random() - 0.5) * 2 + (z > 0 ? 0.5 : -0.5);
            const len = Math.sqrt(dirX*dirX + dirY*dirY + dirZ*dirZ) || 1;
            const startX = x + (dirX / len) * spreadDistance;
            const startY = y + (dirY / len) * spreadDistance;
            const startZ = z + (dirZ / len) * spreadDistance;

            positions.push(startX, startY, startZ);
            initialPositions.push(x, y, z);
            aggregationDelays.push(Math.random() * 0.4);

            const rand = Math.random();
            let color;
            let size = 0.1;

            if (rand < 0.7) {
                color = new THREE.Color().lerpColors(darkGreen, lightGreen, h);
                size = 0.15 + h * 0.1;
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

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('initialPosition', new THREE.Float32BufferAttribute(initialPositions, 3));
        geometry.setAttribute('velocity', new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
        geometry.setAttribute('aggregationDelay', new THREE.Float32BufferAttribute(aggregationDelays, 1));

        const material = new THREE.PointsMaterial({
            size: 0.25,
            vertexColors: true,
            blending: THREE.NormalBlending,
            depthWrite: false,
            transparent: true,
            opacity: 0.95,
            map: this.createCircleTexture()
        });

        this.points = new THREE.Points(geometry, material);
        this.scene.add(this.points);

        const starGeometry = new THREE.SphereGeometry(1.5, 8, 8);
        const starMaterial = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0 });
        this.star = new THREE.Mesh(starGeometry, starMaterial);
        this.star.position.set(0, CONFIG.treeHeight / 2 + 1, 0);
        this.scene.add(this.star);
        
        const starLight = new THREE.PointLight(0xffd700, 2, 50);
        starLight.position.set(0, CONFIG.treeHeight / 2 + 1, 0);
        this.scene.add(starLight);

        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2(9999, 9999);
        this.interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
        this.intersectionPoint = new THREE.Vector3();

        window.addEventListener('mousemove', this.onMouseMove.bind(this));
        window.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: false });
    }

    createSnowSystem() {
        const snowCount = CONFIG.snowParticleCount;
        const snowGeometry = new THREE.BufferGeometry();
        const snowPositions = [];
        const snowSizes = [];
        const snowSpeeds = [];

        for (let i = 0; i < snowCount; i++) {
            const x = (Math.random() - 0.5) * 100;
            const y = Math.random() * 80 - 20;
            const z = (Math.random() - 0.5) * 100;
            
            snowPositions.push(x, y, z);
            snowSizes.push(0.1 + Math.random() * 0.3);
            snowSpeeds.push(0.02 + Math.random() * 0.05);
        }

        snowGeometry.setAttribute('position', new THREE.Float32BufferAttribute(snowPositions, 3));
        snowGeometry.setAttribute('size', new THREE.Float32BufferAttribute(snowSizes, 1));
        snowGeometry.setAttribute('speed', new THREE.Float32BufferAttribute(snowSpeeds, 1));

        const snowMaterial = new THREE.PointsMaterial({
            size: 0.25,
            color: 0xffffff,
            blending: THREE.NormalBlending,
            depthWrite: false,
            transparent: true,
            opacity: 0.7,
            map: this.createCircleTexture()
        });

        this.snow = new THREE.Points(snowGeometry, snowMaterial);
        this.snowSpeeds = snowSpeeds;
        this.scene.add(this.snow);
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
        
        if (CONFIG.aggregationProgress < 1) {
            CONFIG.aggregationProgress += CONFIG.aggregationSpeed;
            if (CONFIG.aggregationProgress >= 1) {
                CONFIG.aggregationProgress = 1;
            }
        }
        
        if (CONFIG.aggregationProgress > 0.7) {
            const starFade = Math.min(1, (CONFIG.aggregationProgress - 0.7) / 0.3);
            this.star.material.opacity = starFade;
        }

        if (this.points) {
            this.updateParticles(time);
        }
        
        if (this.snow) {
            this.updateSnow(time);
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
        const delays = this.points.geometry.attributes.aggregationDelay;
        
        const count = positions.count;
        const mousePos = this.intersectionPoint;

        const returnStrength = CONFIG.returnStrength;
        const mouseStrength = CONFIG.mouseStrength;
        const damping = 0.92;
        const interactionRadius = 5.0;
        const aggProgress = CONFIG.aggregationProgress;

        for (let i = 0; i < count; i++) {
            let px = positions.getX(i);
            let py = positions.getY(i);
            let pz = positions.getZ(i);

            const ix = initials.getX(i);
            const iy = initials.getY(i);
            const iz = initials.getZ(i);
            const delay = delays.getX(i);

            let vx = velocities.getX(i);
            let vy = velocities.getY(i);
            let vz = velocities.getZ(i);

            const particleProgress = Math.max(0, Math.min(1, (aggProgress - delay) / (1 - delay)));
            
            if (particleProgress < 1 && particleProgress > 0) {
                const easeT = particleProgress * particleProgress * particleProgress;
                const aggForce = 0.005 + easeT * 0.025;
                vx += (ix - px) * aggForce;
                vy += (iy - py) * aggForce;
                vz += (iz - pz) * aggForce;
            } else if (particleProgress >= 1) {
                vx += (ix - px) * returnStrength;
                vy += (iy - py) * returnStrength;
                vz += (iz - pz) * returnStrength;
            }

            if (aggProgress > 0.7 && mousePos.x !== undefined) {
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
            }
            
            if (aggProgress > 0.5) {
                vx += Math.sin(time * 2 + py * 0.5) * 0.002;
                vz += Math.cos(time * 1.5 + px * 0.5) * 0.002;
            }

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
        
        if (aggProgress > 0.5) {
            this.points.rotation.y = time * 0.1;
        }
    }

    updateSnow(time) {
        const positions = this.snow.geometry.attributes.position;
        const speeds = this.snow.geometry.attributes.speed;
        const count = positions.count;

        for (let i = 0; i < count; i++) {
            let x = positions.getX(i);
            let y = positions.getY(i);
            let z = positions.getZ(i);
            const speed = speeds.getX(i);

            y -= speed;
            x += Math.sin(time * 0.5 + i) * 0.02;
            z += Math.cos(time * 0.3 + i) * 0.01;

            if (y < -30) {
                y = 50;
                x = (Math.random() - 0.5) * 100;
                z = (Math.random() - 0.5) * 100;
            }

            positions.setXYZ(i, x, y, z);
        }

        positions.needsUpdate = true;
        
        this.snow.rotation.y = time * 0.02;
    }
}

new App();
