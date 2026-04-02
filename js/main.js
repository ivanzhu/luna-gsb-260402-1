import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GUI } from 'lil-gui';

// Configuration
const CONFIG = {
    particleCount: window.innerWidth < 768 ? 5000 : 15000, // Optimize for mobile
    snowCount: 800,
    colors: [0xff0000, 0x00ff00, 0xffd700, 0xffffff], // Red, Green, Gold, White
    treeHeight: 20,
    baseRadius: 8,
    aggregationProgress: 0,
    aggregationSpeed: 0.003,
};

class App {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.width = window.innerWidth;
        this.height = window.innerHeight;

        this.init();
        this.createScene();
        this.animate();
        
        window.addEventListener('resize', this.onResize.bind(this));
        
        // Hide loading screen after animation starts
        setTimeout(() => {
            const loading = document.getElementById('loading');
            if (loading) loading.style.opacity = 0;
        }, 500);
    }

    init() {
        // Scene
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x0a0a20, 0.015);
        
        // Create radial gradient background
        this.createStarBackground();

        // Camera
        this.camera = new THREE.PerspectiveCamera(60, this.width / this.height, 0.1, 1000);
        this.camera.position.set(0, 10, 30);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(this.width, this.height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.container.appendChild(this.renderer.domElement);

        // Controls
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.autoRotate = true;
        this.controls.autoRotateSpeed = 0.5;

        // Post-processing (Bloom)
        this.composer = new EffectComposer(this.renderer);
        const renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(renderPass);

        const bloomPass = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 1.5, 0.4, 0.85);
        bloomPass.threshold = 0.2;
        bloomPass.strength = 1.2; // Intensity of glow
        bloomPass.radius = 0.5;
        this.composer.addPass(bloomPass);

        this.bloomPass = bloomPass; // Store ref for UI
        this.createUI();
    }

    createUI() {
        const gui = new GUI();
        gui.title('控制面板');
        const folder = gui.addFolder('圣诞树设置');
        
        const params = {
            bloomStrength: 1.2,
            bloomThreshold: 0.2,
            interactionForce: 2.0,
            interactionMode: '排斥',
            aggregationSpeed: 0.003,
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
            CONFIG.interactionMode = v === '排斥' ? 'repel' : 'attract';
        });
        folder.add(params, 'aggregationSpeed', 0.001, 0.01).name('聚合速度').onChange(v => {
            CONFIG.aggregationSpeed = v;
        });
        folder.add(params, 'reset').name('重置视角');
        
        // Initialize CONFIG values
        CONFIG.mouseStrength = params.interactionForce;
        CONFIG.interactionMode = params.interactionMode === '排斥' ? 'repel' : 'attract';
        CONFIG.aggregationSpeed = params.aggregationSpeed;
    }

    createScene() {
        // --- Tree Generation Logic ---
        const particleCount = CONFIG.particleCount;
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const initialPositions = [];
        const colors = [];
        const sizes = [];

        const darkGreen = new THREE.Color(0x0d4d0d); // 深森林绿
        const lightGreen = new THREE.Color(0x7cfc00); // 嫩绿
        const red = new THREE.Color(0xff0000);
        const gold = new THREE.Color(0xffd700);
        const white = new THREE.Color(0xffffff);

        const treeHeight = 25;
        const maxRadius = 10;

        for (let i = 0; i < particleCount; i++) {
            // Normalized height (0 to 1)
            const h = Math.random(); 
            // Spiral angle
            const angle = i * 0.1 + Math.random() * Math.PI * 2; 
            
            // Cone shape radius at height h
            const currentRadius = maxRadius * (1 - h) + (Math.random() - 0.5) * 2; 
            
            // Convert to Cartesian
            const x = Math.cos(angle) * currentRadius * Math.sqrt(Math.random());
            const z = Math.sin(angle) * currentRadius * Math.sqrt(Math.random());
            const y = h * treeHeight - (treeHeight / 2);

            // 初始随机位置（用于聚合动画）
            const spread = 30;
            const startX = (Math.random() - 0.5) * spread;
            const startY = (Math.random() - 0.5) * spread + 5;
            const startZ = (Math.random() - 0.5) * spread;

            positions.push(startX, startY, startZ);
            initialPositions.push(x, y, z);

            // Color assignment with vertical gradient
            const rand = Math.random();
            let color;
            let size = 0.1;

            if (rand < 0.7) {
                // 树体：垂直渐变色（深森林绿 -> 嫩绿）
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

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('initialPosition', new THREE.Float32BufferAttribute(initialPositions, 3));
        geometry.setAttribute('velocity', new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));

        // Create snow particles
        this.createSnow();

        // Material
        // Using a custom shader-like material with sprites is best, but PointsMaterial is simpler
        const material = new THREE.PointsMaterial({
            size: 0.2,
            vertexColors: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            transparent: true,
            opacity: 0.8,
            map: this.createCircleTexture() // Optional: Create a soft circle texture
        });

        this.points = new THREE.Points(geometry, material);
        this.scene.add(this.points);

        // Add Top Star
        const starGeometry = new THREE.SphereGeometry(1.5, 8, 8);
        const starMaterial = new THREE.MeshBasicMaterial({ color: 0xffd700 });
        this.star = new THREE.Mesh(starGeometry, starMaterial);
        this.star.position.set(0, CONFIG.treeHeight / 2 + 1, 0);
        this.scene.add(this.star);
        // Add point light for star
        const starLight = new THREE.PointLight(0xffd700, 2, 50);
        starLight.position.set(0, CONFIG.treeHeight / 2 + 1, 0);
        this.scene.add(starLight);

        // Interaction Setup
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2(9999, 9999); // Off-screen default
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

    createStarBackground() {
        const starGeometry = new THREE.BufferGeometry();
        const starCount = 1000;
        const positions = [];
        const colors = [];

        for (let i = 0; i < starCount; i++) {
            const radius = 200;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            
            const x = radius * Math.sin(phi) * Math.cos(theta);
            const y = radius * Math.sin(phi) * Math.sin(theta);
            const z = radius * Math.cos(phi);
            
            positions.push(x, y, z);
            
            const brightness = 0.5 + Math.random() * 0.5;
            colors.push(brightness, brightness, brightness + 0.2);
        }

        starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        starGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

        const starMaterial = new THREE.PointsMaterial({
            size: 0.5,
            vertexColors: true,
            transparent: true,
            opacity: 0.8
        });

        this.stars = new THREE.Points(starGeometry, starMaterial);
        this.scene.add(this.stars);
    }

    createSnow() {
        const snowGeometry = new THREE.BufferGeometry();
        const snowCount = CONFIG.snowCount;
        const positions = [];
        const velocities = [];
        const sizes = [];

        for (let i = 0; i < snowCount; i++) {
            positions.push(
                (Math.random() - 0.5) * 100,
                Math.random() * 80 - 20,
                (Math.random() - 0.5) * 100
            );
            velocities.push(
                (Math.random() - 0.5) * 0.02,
                0.05 + Math.random() * 0.1,
                (Math.random() - 0.5) * 0.02
            );
            sizes.push(0.1 + Math.random() * 0.3);
        }

        snowGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        snowGeometry.setAttribute('velocity', new THREE.Float32BufferAttribute(velocities, 3));
        snowGeometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));

        const snowMaterial = new THREE.PointsMaterial({
            size: 0.25,
            color: 0xffffff,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.snow = new THREE.Points(snowGeometry, snowMaterial);
        this.scene.add(this.snow);
    }

    updateSnow(time) {
        const positions = this.snow.geometry.attributes.position;
        const velocities = this.snow.geometry.attributes.velocity;
        const count = positions.count;

        for (let i = 0; i < count; i++) {
            let px = positions.getX(i);
            let py = positions.getY(i);
            let pz = positions.getZ(i);

            const vx = velocities.getX(i);
            const vy = velocities.getY(i);
            const vz = velocities.getZ(i);

            px += vx + Math.sin(time + i) * 0.01;
            py -= vy;
            pz += vz;

            if (py < -30) {
                py = 60;
                px = (Math.random() - 0.5) * 100;
                pz = (Math.random() - 0.5) * 100;
            }

            positions.setXYZ(i, px, py, pz);
        }

        positions.needsUpdate = true;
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
        
        // Physics Update
        if (this.points) {
            this.updateParticles(time);
        }
        
        if (this.snow) {
            this.updateSnow(time);
        }

        if (this.stars) {
            this.stars.rotation.y = time * 0.01;
        }

        this.controls.update();
        // Use composer instead of renderer
        this.composer.render();
    }

    updateParticles(time) {
        // Aggregation animation
        if (CONFIG.aggregationProgress < 1) {
            CONFIG.aggregationProgress += CONFIG.aggregationSpeed;
            if (CONFIG.aggregationProgress > 1) CONFIG.aggregationProgress = 1;
        }

        // Find intersection of mouse ray with the plane z=0 (or somewhat aligned with tree)
        this.raycaster.setFromCamera(this.mouse, this.camera);
        this.raycaster.ray.intersectPlane(this.interactionPlane, this.intersectionPoint);

        const positions = this.points.geometry.attributes.position;
        const initials = this.points.geometry.attributes.initialPosition;
        const velocities = this.points.geometry.attributes.velocity;
        
        const count = positions.count;
        const mousePos = this.intersectionPoint;

        // Physics Constants (could be controlled via UI)
        const returnStrength = CONFIG.returnStrength || 0.02;
        const mouseStrength = CONFIG.mouseStrength || 2.0;
        const damping = 0.90;
        const interactionRadius = 5.0;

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

            // Aggregation force (only during animation)
            if (CONFIG.aggregationProgress < 1) {
                const delay = i / count * 0.3;
                const effectiveProgress = Math.max(0, Math.min(1, (CONFIG.aggregationProgress - delay) / 0.7));
                const easeProgress = effectiveProgress * effectiveProgress * (3 - 2 * effectiveProgress);
                
                vx += (ix - px) * 0.03 * easeProgress;
                vy += (iy - py) * 0.03 * easeProgress;
                vz += (iz - pz) * 0.03 * easeProgress;
            } else {
                // 1. Return Force (Spring towards initial position)
                vx += (ix - px) * returnStrength;
                vy += (iy - py) * returnStrength;
                vz += (iz - pz) * returnStrength;

                // 2. Mouse Interaction Force (Repulsion/Attraction)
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
            
            // 3. Ambient Movement (Simulate wind/twinkle movement)
            vx += Math.sin(time * 2 + py * 0.5) * 0.002;
            vz += Math.cos(time * 1.5 + px * 0.5) * 0.002;

            // Apply Damping
            vx *= damping;
            vy *= damping;
            vz *= damping;

            // Update Position
            px += vx;
            py += vy;
            pz += vz;

            positions.setXYZ(i, px, py, pz);
            velocities.setXYZ(i, vx, vy, vz);
        }

        positions.needsUpdate = true;
        velocities.needsUpdate = true;
        
        // Rotate tree slowly
        this.points.rotation.y = time * 0.1;
    }
}

// Start application
new App();
