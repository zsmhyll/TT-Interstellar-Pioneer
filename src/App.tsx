import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Trophy, 
  Shield, 
  Zap, 
  Target, 
  Crosshair, 
  Heart,
  Info,
  Keyboard,
  MousePointer2,
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { GameState, Achievement, ACHIEVEMENTS_LIST, GameStats, EnemyType } from './types';

// --- Constants & Config ---
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 900;
const PLAYER_SPEED = 10; // 提高基础速度以适应鼠标跟随
const BULLET_SPEED = 12;
const INITIAL_LIVES = 3;
const INVINCIBILITY_DURATION = 2000; // ms

// 资源路径配置 (本地运行时可替换这些文件)
const ASSETS = {
  PLAYER: '/assets/player.png',
  ENEMY_BASIC: '/assets/enemy_basic.png',
  ENEMY_FAST: '/assets/enemy_fast.png',
  ENEMY_HEAVY: '/assets/enemy_heavy.png',
};

// --- Classes ---

class Star {
// ... (rest of the classes remain similar but I need to update Enemy.draw)
  x: number;
  y: number;
  size: number;
  speed: number;
  opacity: number;

  constructor(width: number, height: number) {
    this.x = Math.random() * width;
    this.y = Math.random() * height;
    this.size = Math.random() * 2;
    this.speed = Math.random() * 2 + 0.5;
    this.opacity = Math.random();
  }

  update(height: number) {
    this.y += this.speed;
    if (this.y > height) {
      this.y = -10;
      this.x = Math.random() * CANVAS_WIDTH;
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;

  constructor(x: number, y: number, color: string) {
    this.x = x;
    this.y = y;
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 4 + 1;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = 1.0;
    this.color = color;
    this.size = Math.random() * 3 + 1;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 0.02;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = this.life;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;
  }
}

class Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number = 4;
  color: string = '#3b82f6';
  isEnemy: boolean;

  constructor(x: number, y: number, vx: number = 0, vy: number = -BULLET_SPEED, isEnemy: boolean = false) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.isEnemy = isEnemy;
    if (isEnemy) {
      this.color = '#f87171'; // Reddish for enemy bullets
      this.radius = 5;
    }
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.color;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

class Enemy {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  health: number;
  type: EnemyType;
  color: string;
  scoreValue: number;
  shootTimer: number = 0;
  shootInterval: number;

  constructor(type: EnemyType, level: number) {
    this.type = type;
    this.x = Math.random() * (CANVAS_WIDTH - 40) + 20;
    this.y = -50;
    
    const levelMultiplier = 1 + (level - 1) * 0.1;

    // Randomize initial shoot timer so they don't all shoot at once
    this.shootTimer = Math.random() * 100;

    switch (type) {
      case 'FAST':
        this.width = 50;
        this.height = 50;
        this.speed = (Math.random() * 2 + 4) * levelMultiplier;
        this.health = 1;
        this.color = '#10b981'; // Emerald
        this.scoreValue = 150;
        this.shootInterval = 150; // Faster enemies shoot less often or not at all? Let's give them a chance.
        break;
      case 'HEAVY':
        this.width = 100;
        this.height = 80;
        this.speed = (Math.random() * 1 + 1.5) * levelMultiplier;
        this.health = 3;
        this.color = '#f59e0b'; // Amber
        this.scoreValue = 300;
        this.shootInterval = 80; // Heavy enemies shoot more often
        break;
      case 'BASIC':
      default:
        this.width = 70;
        this.height = 70;
        this.speed = (Math.random() * 1.5 + 2) * levelMultiplier;
        this.health = 1;
        this.color = '#ef4444'; // Red
        this.scoreValue = 100;
        this.shootInterval = 120;
        break;
    }
  }

  update() {
    this.y += this.speed;
    this.shootTimer++;
  }

  canShoot(): boolean {
    if (this.shootTimer >= this.shootInterval) {
      this.shootTimer = 0;
      return true;
    }
    return false;
  }

  draw(ctx: CanvasRenderingContext2D, images?: Record<string, HTMLImageElement | null>) {
    const img = images ? images[this.type] : null;

    if (img && img.complete && img.naturalWidth !== 0) {
      ctx.drawImage(img, this.x, this.y, this.width, this.height);
    } else {
      ctx.shadowBlur = 15;
      ctx.shadowColor = this.color;
      ctx.fillStyle = this.color;
      
      // Draw a more stylized enemy ship
      ctx.beginPath();
      if (this.type === 'HEAVY') {
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + this.width, this.y);
        ctx.lineTo(this.x + this.width * 0.8, this.y + this.height);
        ctx.lineTo(this.x + this.width * 0.2, this.y + this.height);
      } else if (this.type === 'FAST') {
        ctx.moveTo(this.x + this.width / 2, this.y + this.height);
        ctx.lineTo(this.x, this.y);
        ctx.lineTo(this.x + this.width, this.y);
      } else {
        ctx.moveTo(this.x + this.width / 2, this.y + this.height);
        ctx.lineTo(this.x, this.y + this.height * 0.2);
        ctx.lineTo(this.x + this.width / 2, this.y);
        ctx.lineTo(this.x + this.width, this.y + this.height * 0.2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    
    // Health bar for heavy enemies
    if (this.type === 'HEAVY' && this.health < 3) {
      ctx.fillStyle = '#333';
      ctx.fillRect(this.x, this.y - 10, this.width, 4);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(this.x, this.y - 10, (this.health / 3) * this.width, 4);
    }
  }
}

class PowerUp {
  x: number;
  y: number;
  size: number = 30;
  type: 'TRIPLE' | 'SHIELD';
  speed: number = 3;
  color: string;

  constructor() {
    this.x = Math.random() * (CANVAS_WIDTH - 40) + 20;
    this.y = -50;
    this.type = Math.random() > 0.5 ? 'TRIPLE' : 'SHIELD';
    this.color = this.type === 'TRIPLE' ? '#a855f7' : '#3b82f6'; // Purple or Blue
  }

  update() {
    this.y += this.speed;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.shadowBlur = 20;
    ctx.shadowColor = this.color;
    ctx.fillStyle = this.color;
    
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size / 2, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = 'white';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.type === 'TRIPLE' ? '3' : 'S', this.x, this.y);
    
    ctx.shadowBlur = 0;
  }
}

// --- Main Component ---

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>('START');
  const [stats, setStats] = useState<GameStats>({
    score: 0,
    level: 1,
    lives: INITIAL_LIVES,
    kills: 0,
    shieldsCollected: 0
  });
  const [achievements, setAchievements] = useState<Achievement[]>(ACHIEVEMENTS_LIST);
  const [unlockedAchievement, setUnlockedAchievement] = useState<Achievement | null>(null);
  const [showWarning, setShowWarning] = useState(false);
  const [showLevelUp, setShowLevelUp] = useState(false);

  // Game Engine Refs
  const engineRef = useRef({
    player: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 100, width: 80, height: 80, isInvincible: false, invincibilityTimer: 0, hasShield: false, hasTripleShot: false, tripleShotTimer: 0 },
    bullets: [] as Bullet[],
    enemyBullets: [] as Bullet[],
    enemies: [] as Enemy[],
    powerUps: [] as PowerUp[],
    particles: [] as Particle[],
    stars: [] as Star[],
    images: {
      PLAYER: null as HTMLImageElement | null,
      BASIC: null as HTMLImageElement | null,
      FAST: null as HTMLImageElement | null,
      HEAVY: null as HTMLImageElement | null,
    },
    keys: {} as Record<string, boolean>,
    mousePos: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 100 },
    isLeftMouseDown: false,
    lastShotTime: 0,
    enemySpawnTimer: 0,
    powerUpSpawnTimer: 0,
    animationFrameId: 0,
    lastTime: 0
  });

  // --- Achievement Logic ---
  const unlockAchievement = useCallback((id: string) => {
    setAchievements(prev => {
      const achievement = prev.find(a => a.id === id);
      if (achievement && !achievement.unlocked) {
        const updated = prev.map(a => a.id === id ? { ...a, unlocked: true } : a);
        setUnlockedAchievement(achievement);
        setTimeout(() => setUnlockedAchievement(null), 3000);
        return updated;
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    if (stats.kills === 1) unlockAchievement('first_blood');
    if (stats.level === 3) unlockAchievement('survivor');
    if (stats.kills >= 50) unlockAchievement('sharpshooter');
    if (stats.shieldsCollected >= 3) unlockAchievement('shield_master');
    if (stats.score >= 5000) unlockAchievement('elite_pilot');
  }, [stats, unlockAchievement]);

  // --- Initialization ---
  useEffect(() => {
    const engine = engineRef.current;
    for (let i = 0; i < 100; i++) {
      engine.stars.push(new Star(CANVAS_WIDTH, CANVAS_HEIGHT));
    }

    // Load Images
    const loadImg = (src: string) => {
      const img = new Image();
      img.src = src;
      return img;
    };

    engine.images.PLAYER = loadImg(ASSETS.PLAYER);
    engine.images.BASIC = loadImg(ASSETS.ENEMY_BASIC);
    engine.images.FAST = loadImg(ASSETS.ENEMY_FAST);
    engine.images.HEAVY = loadImg(ASSETS.ENEMY_HEAVY);
  }, []);

  // --- Game Loop ---
  const gameLoop = useCallback((timestamp: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const engine = engineRef.current;
    const deltaTime = timestamp - engine.lastTime;
    engine.lastTime = timestamp;

    if (gameState === 'PLAYING') {
      update(deltaTime);
    }
    
    draw(ctx);
    
    engine.animationFrameId = requestAnimationFrame(gameLoop);
  }, [gameState]);

  useEffect(() => {
    engineRef.current.animationFrameId = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(engineRef.current.animationFrameId);
  }, [gameLoop]);

  // --- Update Logic ---
  const update = (deltaTime: number) => {
    const engine = engineRef.current;
    
    // 1. Stars
    engine.stars.forEach(star => star.update(CANVAS_HEIGHT));

    // 2. Player Movement (Mouse Follow)
    const targetX = engine.mousePos.x - engine.player.width / 2;
    const targetY = engine.mousePos.y - engine.player.height / 2;
    
    // Smooth movement towards mouse
    engine.player.x += (targetX - engine.player.x) * 0.15;
    engine.player.y += (targetY - engine.player.y) * 0.15;

    // Boundary check
    engine.player.x = Math.max(0, Math.min(CANVAS_WIDTH - engine.player.width, engine.player.x));
    engine.player.y = Math.max(0, Math.min(CANVAS_HEIGHT - engine.player.height, engine.player.y));

    // 3. Shooting (Left Click or Space)
    const now = Date.now();
    if ((engine.keys[' '] || engine.isLeftMouseDown) && now - engine.lastShotTime > 200) {
      const centerX = engine.player.x + engine.player.width / 2;
      const topY = engine.player.y;
      
      if (engine.player.hasTripleShot) {
        engine.bullets.push(new Bullet(centerX, topY));
        engine.bullets.push(new Bullet(centerX, topY, -2, -BULLET_SPEED));
        engine.bullets.push(new Bullet(centerX, topY, 2, -BULLET_SPEED));
      } else {
        engine.bullets.push(new Bullet(centerX, topY));
      }
      engine.lastShotTime = now;
    }

    // Power-up timers
    if (engine.player.hasTripleShot) {
      engine.player.tripleShotTimer -= deltaTime;
      if (engine.player.tripleShotTimer <= 0) engine.player.hasTripleShot = false;
    }
    if (engine.player.isInvincible) {
      engine.player.invincibilityTimer -= deltaTime;
      if (engine.player.invincibilityTimer <= 0) engine.player.isInvincible = false;
    }

    // 4. Bullets
    engine.bullets.forEach((bullet, bIdx) => {
      bullet.update();
      if (bullet.y < -20) engine.bullets.splice(bIdx, 1);
    });

    // Enemy Bullets
    engine.enemyBullets.forEach((bullet, bIdx) => {
      bullet.update();
      if (bullet.y > CANVAS_HEIGHT + 20) {
        engine.enemyBullets.splice(bIdx, 1);
        return;
      }

      // Collision with player
      if (
        !engine.player.isInvincible &&
        bullet.x > engine.player.x &&
        bullet.x < engine.player.x + engine.player.width &&
        bullet.y > engine.player.y &&
        bullet.y < engine.player.y + engine.player.height
      ) {
        engine.enemyBullets.splice(bIdx, 1);
        if (engine.player.hasShield) {
          engine.player.hasShield = false;
          // Shield break explosion
          for (let i = 0; i < 20; i++) {
            engine.particles.push(new Particle(engine.player.x + engine.player.width / 2, engine.player.y + engine.player.height / 2, '#3b82f6'));
          }
        } else {
          setStats(prev => {
            const newLives = prev.lives - 1;
            if (newLives <= 0) setGameState('GAMEOVER');
            return { ...prev, lives: newLives };
          });
          engine.player.isInvincible = true;
          engine.player.invincibilityTimer = INVINCIBILITY_DURATION;
        }
      }
    });

    // 5. Enemies
    engine.enemySpawnTimer += deltaTime;
    const spawnInterval = Math.max(500, 2000 - (stats.level * 150));
    if (engine.enemySpawnTimer > spawnInterval) {
      const types: EnemyType[] = ['BASIC', 'BASIC', 'BASIC', 'FAST', 'FAST', 'HEAVY'];
      const type = types[Math.floor(Math.random() * types.length)];
      engine.enemies.push(new Enemy(type, stats.level));
      engine.enemySpawnTimer = 0;
    }

    engine.enemies.forEach((enemy, eIdx) => {
      enemy.update();
      
      // Enemy shooting
      if (enemy.canShoot()) {
        engine.enemyBullets.push(new Bullet(enemy.x + enemy.width / 2, enemy.y + enemy.height, 0, 6, true));
      }

      // Escape check
      if (enemy.y > CANVAS_HEIGHT) {
        engine.enemies.splice(eIdx, 1);
        setStats(prev => ({ ...prev, score: Math.max(0, prev.score - 50) }));
        setShowWarning(true);
        setTimeout(() => setShowWarning(false), 1000);
      }

      // Collision with bullets
      engine.bullets.forEach((bullet, bIdx) => {
        if (
          bullet.x > enemy.x && 
          bullet.x < enemy.x + enemy.width && 
          bullet.y > enemy.y && 
          bullet.y < enemy.y + enemy.height
        ) {
          enemy.health--;
          engine.bullets.splice(bIdx, 1);
          
          if (enemy.health <= 0) {
            // Explosion
            for (let i = 0; i < 15; i++) {
              engine.particles.push(new Particle(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, enemy.color));
            }
            
            setStats(prev => {
              const newKills = prev.kills + 1;
              const newScore = prev.score + enemy.scoreValue;
              const nextLevelThreshold = prev.level * 20;
              
              if (newKills >= nextLevelThreshold) {
                setShowLevelUp(true);
                setTimeout(() => setShowLevelUp(false), 2000);
                engine.enemies = []; // Clear current enemies
                return { ...prev, score: newScore, kills: newKills, level: prev.level + 1 };
              }
              
              return { ...prev, score: newScore, kills: newKills };
            });
            engine.enemies.splice(eIdx, 1);
          }
        }
      });

      // Collision with player
      if (
        !engine.player.isInvincible &&
        engine.player.x < enemy.x + enemy.width &&
        engine.player.x + engine.player.width > enemy.x &&
        engine.player.y < enemy.y + enemy.height &&
        engine.player.y + engine.player.height > enemy.y
      ) {
        if (engine.player.hasShield) {
          engine.player.hasShield = false;
          engine.enemies.splice(eIdx, 1);
          // Shield break explosion
          for (let i = 0; i < 20; i++) {
            engine.particles.push(new Particle(engine.player.x + engine.player.width / 2, engine.player.y + engine.player.height / 2, '#3b82f6'));
          }
        } else {
          setStats(prev => {
            const newLives = prev.lives - 1;
            if (newLives <= 0) setGameState('GAMEOVER');
            return { ...prev, lives: newLives };
          });
          engine.player.isInvincible = true;
          engine.player.invincibilityTimer = INVINCIBILITY_DURATION;
          engine.enemies.splice(eIdx, 1);
        }
      }
    });

    // 6. PowerUps
    engine.powerUpSpawnTimer += deltaTime;
    if (engine.powerUpSpawnTimer > 10000) {
      engine.powerUps.push(new PowerUp());
      engine.powerUpSpawnTimer = 0;
    }

    engine.powerUps.forEach((pu, pIdx) => {
      pu.update();
      if (pu.y > CANVAS_HEIGHT) engine.powerUps.splice(pIdx, 1);

      if (
        engine.player.x < pu.x + pu.size &&
        engine.player.x + engine.player.width > pu.x &&
        engine.player.y < pu.y + pu.size &&
        engine.player.y + engine.player.height > pu.y
      ) {
        if (pu.type === 'TRIPLE') {
          engine.player.hasTripleShot = true;
          engine.player.tripleShotTimer = 8000;
        } else {
          engine.player.hasShield = true;
          setStats(prev => ({ ...prev, shieldsCollected: prev.shieldsCollected + 1 }));
        }
        engine.powerUps.splice(pIdx, 1);
      }
    });

    // 7. Particles
    engine.particles.forEach((p, idx) => {
      p.update();
      if (p.life <= 0) engine.particles.splice(idx, 1);
    });
  };

  // --- Draw Logic ---
  const draw = (ctx: CanvasRenderingContext2D) => {
    const engine = engineRef.current;
    
    // Clear
    ctx.fillStyle = '#020617'; // Slate 950
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Stars
    engine.stars.forEach(star => star.draw(ctx));

    // Particles
    engine.particles.forEach(p => p.draw(ctx));

    // PowerUps
    engine.powerUps.forEach(pu => pu.draw(ctx));

    // Enemies
    engine.enemies.forEach(enemy => enemy.draw(ctx, engine.images));

    // Bullets
    engine.bullets.forEach(bullet => bullet.draw(ctx));
    engine.enemyBullets.forEach(bullet => bullet.draw(ctx));

    // Player
    if (!engine.player.isInvincible || Math.floor(Date.now() / 100) % 2 === 0) {
      const playerImg = engine.images.PLAYER;
      if (playerImg && playerImg.complete && playerImg.naturalWidth !== 0) {
        ctx.drawImage(playerImg, engine.player.x, engine.player.y, engine.player.width, engine.player.height);
      } else {
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#3b82f6';
        ctx.fillStyle = '#3b82f6';
        
        // Draw player ship
        ctx.beginPath();
        ctx.moveTo(engine.player.x + engine.player.width / 2, engine.player.y);
        ctx.lineTo(engine.player.x, engine.player.y + engine.player.height);
        ctx.lineTo(engine.player.x + engine.player.width / 2, engine.player.y + engine.player.height * 0.8);
        ctx.lineTo(engine.player.x + engine.player.width, engine.player.y + engine.player.height);
        ctx.closePath();
        ctx.fill();
        
        // Cockpit
        ctx.fillStyle = '#93c5fd';
        ctx.beginPath();
        ctx.arc(engine.player.x + engine.player.width / 2, engine.player.y + engine.player.height * 0.4, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shield visual
      if (engine.player.hasShield) {
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(engine.player.x + engine.player.width / 2, engine.player.y + engine.player.height / 2, engine.player.width * 0.8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      
      ctx.shadowBlur = 0;
    }
  };

  // --- Input Handling ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      engineRef.current.keys[e.key] = true;
      if (e.key === 'p' || e.key === 'P') {
        setGameState(prev => prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      engineRef.current.keys[e.key] = false;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      engineRef.current.mousePos = {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const touch = e.touches[0];
      engineRef.current.mousePos = {
        x: (touch.clientX - rect.left) * scaleX,
        y: (touch.clientY - rect.top) * scaleY
      };
      // Auto-shoot on touch move
      const now = Date.now();
      if (now - engineRef.current.lastShotTime > 200) {
        engineRef.current.isLeftMouseDown = true;
      }
    };

    const handleTouchEnd = () => {
      engineRef.current.isLeftMouseDown = false;
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0) { // Left click
        engineRef.current.isLeftMouseDown = true;
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        engineRef.current.isLeftMouseDown = false;
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('touchstart', handleTouchMove, { passive: false });

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchstart', handleTouchMove);
    };
  }, []);

  const startGame = () => {
    setStats({ score: 0, level: 1, lives: INITIAL_LIVES, kills: 0, shieldsCollected: 0 });
    engineRef.current = {
      ...engineRef.current,
      player: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 100, width: 80, height: 80, isInvincible: false, invincibilityTimer: 0, hasShield: false, hasTripleShot: false, tripleShotTimer: 0 },
      bullets: [],
      enemyBullets: [],
      enemies: [],
      powerUps: [],
      particles: [],
      lastShotTime: 0,
      enemySpawnTimer: 0,
      powerUpSpawnTimer: 0
    };
    setGameState('PLAYING');
  };

  return (
    <div className="relative w-full h-screen flex items-center justify-center bg-slate-950 font-sans overflow-hidden p-2 sm:p-4">
      {/* Dynamic Star Background (CSS fallback) */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black opacity-50" />

      {/* Main Game Container - Responsive Box */}
      <div className="relative w-full max-w-[800px] aspect-[8/9] max-h-[95vh] rounded-2xl overflow-hidden border border-white/10 shadow-2xl shadow-blue-500/10 bg-black flex flex-col">
        
        {/* Canvas Layer */}
        <canvas 
          ref={canvasRef} 
          width={CANVAS_WIDTH} 
          height={CANVAS_HEIGHT}
          className="w-full h-full cursor-crosshair touch-none"
        />

        {/* HUD Overlay - Integrated inside the box */}
        {gameState !== 'START' && (
          <div className="absolute top-0 left-0 w-full p-3 sm:p-5 flex justify-between items-start pointer-events-none z-10">
            <div className="flex flex-col gap-2">
              <div className="glass px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl flex items-center gap-2 sm:gap-3">
                <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500" />
                <span className="text-slate-400 text-[10px] sm:text-xs uppercase tracking-widest mr-1">得分</span>
                <span className="text-lg sm:text-2xl font-display font-bold text-white tracking-wider">{stats.score.toLocaleString()}</span>
              </div>
              <div className="flex gap-1.5">
                {Array.from({ length: INITIAL_LIVES }).map((_, i) => (
                  <Heart 
                    key={i} 
                    className={cn(
                      "w-4 h-4 sm:w-6 sm:h-6 transition-all duration-300",
                      i < stats.lives ? "text-red-500 fill-red-500" : "text-slate-700"
                    )} 
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col items-end gap-2 pointer-events-auto">
              <div className="glass px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl flex items-center gap-2 sm:gap-3">
                <span className="text-slate-400 text-[10px] sm:text-xs uppercase tracking-widest">关卡</span>
                <span className="text-lg sm:text-2xl font-display font-bold text-blue-400">{stats.level}</span>
              </div>
              <button 
                onClick={() => setGameState('START')}
                className="glass px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl flex items-center gap-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 sm:w-4 sm:h-4" />
                <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest">退出</span>
              </button>
            </div>
          </div>
        )}

        {/* Game States Overlays */}
        <AnimatePresence>
          {gameState === 'START' && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-md p-6 text-center z-20"
            >
              <motion.h1 
                initial={{ y: -50 }}
                animate={{ y: 0 }}
                className="text-4xl sm:text-6xl md:text-7xl font-display font-black text-white mb-2 sm:mb-4 tracking-tighter italic"
              >
                天天<span className="text-blue-500">星际先锋</span>
              </motion.h1>
              <p className="text-slate-400 max-w-md mb-8 sm:mb-12 text-sm sm:text-lg leading-relaxed px-4">
                穿越深邃宇宙，击退敌军侵袭。你是人类最后的希望。
              </p>
              
              <div className="flex flex-col gap-4 w-full max-w-xs">
                <button 
                  onClick={startGame}
                  className="group relative px-8 py-4 sm:px-12 sm:py-5 bg-blue-600 hover:bg-blue-500 text-white rounded-full font-bold text-lg sm:text-xl transition-all hover:scale-105 active:scale-95 shadow-lg shadow-blue-500/40"
                >
                  <span className="flex items-center justify-center gap-3">
                    <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current" /> 立即出击
                  </span>
                </button>

                {/* Integrated Info for Mobile/Desktop Start Screen */}
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="glass p-3 rounded-xl text-left">
                    <p className="text-[10px] text-blue-400 font-bold uppercase mb-1">操作</p>
                    <p className="text-[10px] text-slate-400">鼠标/触摸 移动</p>
                    <p className="text-[10px] text-slate-400">左键 射击</p>
                  </div>
                  <div className="glass p-3 rounded-xl text-left">
                    <p className="text-[10px] text-purple-400 font-bold uppercase mb-1">道具</p>
                    <p className="text-[10px] text-slate-400">3: 三向子弹</p>
                    <p className="text-[10px] text-slate-400">S: 能量护盾</p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {gameState === 'PAUSED' && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-md z-30"
            >
              <div className="glass p-8 sm:p-12 rounded-3xl flex flex-col items-center gap-6 sm:gap-8 border-white/20">
                <h2 className="text-3xl sm:text-5xl font-display font-bold text-white">游戏暂停</h2>
                <div className="flex flex-col sm:flex-row gap-4">
                  <button 
                    onClick={() => setGameState('PLAYING')}
                    className="px-6 py-3 sm:px-8 sm:py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-bold flex items-center gap-2 transition-all"
                  >
                    <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" /> 继续游戏
                  </button>
                  <button 
                    onClick={() => setGameState('START')}
                    className="px-6 py-3 sm:px-8 sm:py-4 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl font-bold flex items-center gap-2 transition-all"
                  >
                    <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" /> 退出游戏
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {gameState === 'GAMEOVER' && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-lg p-6 z-40"
            >
              <motion.div 
                initial={{ y: 50 }}
                animate={{ y: 0 }}
                className="glass p-8 sm:p-10 rounded-3xl max-w-md w-full flex flex-col items-center gap-4 sm:gap-6 text-center"
              >
                <h2 className="text-4xl sm:text-5xl font-display font-bold text-red-500">任务失败</h2>
                <div className="grid grid-cols-2 gap-3 sm:gap-4 w-full">
                  <div className="bg-white/5 p-3 sm:p-4 rounded-2xl">
                    <p className="text-slate-400 text-[10px] sm:text-xs uppercase tracking-widest mb-1">最终得分</p>
                    <p className="text-xl sm:text-3xl font-display font-bold text-white">{stats.score}</p>
                  </div>
                  <div className="bg-white/5 p-3 sm:p-4 rounded-2xl">
                    <p className="text-slate-400 text-[10px] sm:text-xs uppercase tracking-widest mb-1">最高关卡</p>
                    <p className="text-xl sm:text-3xl font-display font-bold text-blue-400">{stats.level}</p>
                  </div>
                </div>

                <div className="w-full text-left">
                  <p className="text-slate-400 text-[10px] sm:text-xs uppercase tracking-widest mb-2 sm:mb-3">本次获得成就</p>
                  <div className="flex flex-wrap gap-2">
                    {achievements.filter(a => a.unlocked).length > 0 ? (
                      achievements.filter(a => a.unlocked).map(a => (
                        <div key={a.id} className="bg-yellow-500/20 border border-yellow-500/50 px-2.5 py-1 rounded-full text-[10px] text-yellow-500 flex items-center gap-1">
                          <Trophy className="w-3 h-3" /> {a.title}
                        </div>
                      ))
                    ) : (
                      <p className="text-slate-500 text-xs italic">暂无成就解锁</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-3 w-full">
                  <button 
                    onClick={startGame}
                    className="w-full py-4 sm:py-5 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-bold text-lg sm:text-xl flex items-center justify-center gap-3 transition-all shadow-lg shadow-blue-500/20"
                  >
                    <RotateCcw className="w-5 h-5 sm:w-6 sm:h-6" /> 重新开始
                  </button>
                  <button 
                    onClick={() => setGameState('START')}
                    className="w-full py-3 sm:py-4 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl font-bold text-base sm:text-lg flex items-center justify-center gap-3 transition-all"
                  >
                    返回主菜单
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* In-game Notifications */}
        <AnimatePresence>
          {showWarning && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute bottom-12 sm:bottom-24 left-1/2 -translate-x-1/2 bg-red-500/20 border border-red-500 text-red-500 px-4 py-1.5 sm:px-6 sm:py-2 rounded-full font-bold text-xs sm:text-sm flex items-center gap-2 z-10"
            >
              <Target className="w-4 h-4 sm:w-5 sm:h-5" /> 敌机逃脱！扣分警告
            </motion.div>
          )}
          {showLevelUp && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.5 }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center z-10"
            >
              <h2 className="text-4xl sm:text-6xl font-display font-black text-blue-400 italic tracking-tighter drop-shadow-[0_0_15px_rgba(59,130,246,0.5)]">
                等级提升!
              </h2>
              <p className="text-white text-lg sm:text-xl font-bold mt-2">难度已增加</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Achievement Unlock Popup - Floating outside but fixed to screen */}
      <AnimatePresence>
        {unlockedAchievement && (
          <motion.div 
            initial={{ x: 300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 300, opacity: 0 }}
            className="fixed top-4 right-4 sm:top-8 sm:right-8 z-50 glass p-3 sm:p-5 rounded-2xl border-yellow-500/50 flex items-center gap-3 sm:gap-4 shadow-2xl shadow-yellow-500/20"
          >
            <div className="w-10 h-10 sm:w-12 h-12 bg-yellow-500 rounded-xl flex items-center justify-center text-black">
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <p className="text-[10px] text-yellow-500 font-bold uppercase tracking-widest">成就达成！</p>
              <h3 className="text-sm sm:text-lg font-bold text-white">{unlockedAchievement.title}</h3>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
