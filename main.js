import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

class CoffeeScene {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        if (!this.container) {
            console.error("No container found");
            return;
        }

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, this.container.clientWidth / (this.container.clientHeight || 500), 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.mouse = new THREE.Vector2();
        this.targetRotation = new THREE.Vector2();
        
        this.init();
    }

    init() {
        // Ensure container has dimensions
        const width = this.container.clientWidth || window.innerWidth / 2;
        const height = this.container.clientHeight || window.innerHeight;
        
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.container.appendChild(this.renderer.domElement);

        this.camera.position.set(0, 3, 10); // Raised camera slightly

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 2.0); // Boosted
        this.scene.add(ambientLight);

        this.spotLight = new THREE.SpotLight(0xfff3e0, 20, 50, Math.PI / 4, 0.5, 1);
        this.spotLight.position.set(5, 15, 5);
        this.spotLight.castShadow = true;
        this.scene.add(this.spotLight);

        const pointLight = new THREE.PointLight(0xffffff, 5);
        pointLight.position.set(-5, 5, 5);
        this.scene.add(pointLight);

        this.createFloor();
        this.createCup();
        this.createSteam();

        window.addEventListener('resize', () => this.onWindowResize());
        window.addEventListener('mousemove', (e) => this.onMouseMove(e));
        
        this.isTabActive = true;
        document.addEventListener('visibilitychange', () => {
            this.isTabActive = !document.hidden;
        });

        console.log("Three.js Scene Initialized");
        this.animate();
    }

    createFloor() {
        const floorGeometry = new THREE.PlaneGeometry(50, 50); // Larger plane to avoid cutting
        const floorMaterial = new THREE.ShadowMaterial({ opacity: 0.2 });
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -3.5; // Lowered floor relative to cup
        floor.receiveShadow = true;
        this.scene.add(floor);
    }

    createCup() {
        const cupContainer = new THREE.Group();
        this.cupContainer = cupContainer;
        
        const cupGroup = new THREE.Group();
        this.cupGroup = cupGroup;
        cupContainer.add(cupGroup);

        const loader = new GLTFLoader();
        
        loader.load('coffee_cup.glb', (gltf) => {
            const model = gltf.scene;
            console.log("Model loaded successfully");
            
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            
            model.position.x += (model.position.x - center.x);
            model.position.y += (model.position.y - center.y);
            model.position.z += (model.position.z - center.z);
            
            const scale = 1.8 / size.y; 
            model.scale.setScalar(scale);
            model.position.y = 1.0; // Raise model within its group
            
            model.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    if (child.material) {
                        child.material.side = THREE.DoubleSide;
                    }
                }
            });
            
            cupGroup.add(model);
        }, undefined, (error) => {
            console.error('GLB Load Error - Checking Folder and Server:', error);
            // Fallback: If model fails, show a placeholder so user knows Three.js is working
            const geometry = new THREE.SphereGeometry(2, 32, 32);
            const material = new THREE.MeshStandardMaterial({ 
                color: 0x4a3222,
                roughness: 0.1,
                metalness: 0.1
            });
            const sphere = new THREE.Mesh(geometry, material);
            cupGroup.add(sphere);
        });

        this.scene.add(cupContainer);
    }

    onMouseMove(event) {
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
        
        this.targetRotation.x = this.mouse.y * 0.5;
        this.targetRotation.y = this.mouse.x * 0.8;

        if (this.spotLight) {
            this.spotLight.position.x = this.mouse.x * 15;
        }
    }

    onWindowResize() {
        if (!this.container) return;
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }

    createSteam() {
        this.steamParticles = [];
        const particleCount = 20;
        const geometry = new THREE.SphereGeometry(0.15, 8, 8);
        
        for (let i = 0; i < particleCount; i++) {
            const material = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.15
            });
            const particle = new THREE.Mesh(geometry, material);
            this.resetParticle(particle);
            particle.userData.life = Math.random();
            this.scene.add(particle);
            this.steamParticles.push(particle);
        }
    }

    resetParticle(particle) {
        particle.position.set((Math.random() - 0.5) * 0.8, 1.0, (Math.random() - 0.5) * 0.8);
        particle.scale.setScalar(0.5 + Math.random());
        particle.userData.life = 0;
        particle.userData.speed = 0.005 + Math.random() * 0.01;
    }

    updateSteam() {
        this.steamParticles.forEach(particle => {
            particle.userData.life += particle.userData.speed;
            particle.position.y += 0.02;
            particle.material.opacity = (1 - particle.userData.life) * 0.2;
            if (particle.userData.life >= 1) this.resetParticle(particle);
        });
    }

    animate() {
        if (!this.isTabActive) {
            requestAnimationFrame(() => this.animate());
            return;
        }

        const time = performance.now() * 0.001;
        if (this.cupContainer && this.cupGroup) {
            this.cupGroup.position.y = Math.sin(time * 0.7) * 0.2;
            this.cupContainer.rotation.x = THREE.MathUtils.lerp(this.cupContainer.rotation.x, this.targetRotation.x, 0.05);
            this.cupContainer.rotation.y = THREE.MathUtils.lerp(this.cupContainer.rotation.y, this.targetRotation.y + time * 0.2, 0.05);
        }

        if (this.steamParticles) this.updateSteam();

        this.renderer.render(this.scene, this.camera);
        requestAnimationFrame(() => this.animate());
    }
}

// Start as soon as DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new CoffeeScene('canvas-container');
});
