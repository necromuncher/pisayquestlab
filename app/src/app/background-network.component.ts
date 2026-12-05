import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';

interface AtomMotif {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  electrons: number;
}

interface DnaMotif {
  x: number;
  y: number;
  height: number;
  phase: number;
  speed: number;
}

@Component({
  selector: 'pq-background-network',
  standalone: true,
  template: `
    <canvas #canvas class="background-network" data-testid="background-network" aria-hidden="true"></canvas>
  `,
})
export class BackgroundNetworkComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas', { static: true }) private canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly reducedMotion = this.mediaQuery.matches;
  private context?: CanvasRenderingContext2D;
  private atoms: AtomMotif[] = [];
  private dna: DnaMotif[] = [];
  private animationFrame = 0;
  private lastFrame = 0;
  private width = 0;
  private height = 0;
  private pixelRatio = 1;
  private resizeObserver?: ResizeObserver;

  private readonly renderFrame = (time: number): void => {
    if (time - this.lastFrame >= 50) {
      this.draw(time);
      this.lastFrame = time;
    }
    if (!this.reducedMotion) this.animationFrame = requestAnimationFrame(this.renderFrame);
  };

  ngAfterViewInit(): void {
    const canvas = this.canvasRef.nativeElement;
    this.context = canvas.getContext('2d') ?? undefined;
    if (!this.context) {
      canvas.dataset['status'] = 'unsupported';
      return;
    }

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(document.documentElement);
    this.resize();
    if (!this.reducedMotion) this.animationFrame = requestAnimationFrame(this.renderFrame);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animationFrame);
    this.resizeObserver?.disconnect();
  }

  private resize(): void {
    const canvas = this.canvasRef.nativeElement;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(this.width * this.pixelRatio);
    canvas.height = Math.round(this.height * this.pixelRatio);
    this.context?.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    this.createMotifs();
    canvas.dataset['status'] = 'ready';
    this.draw(performance.now());
  }

  private createMotifs(): void {
    const random = this.seededRandom(2417);
    const area = (this.width * this.height) / 100_000;
    const atomCount = Math.max(5, Math.min(12, Math.round(area * 0.65)));
    this.atoms = Array.from({ length: atomCount }, (_, index) => ({
      x: random() * this.width,
      y: random() * this.height,
      size: 15 + random() * 12,
      phase: random() * Math.PI * 2,
      speed: 0.00008 + random() * 0.00008,
      electrons: 2 + (index % 2),
    }));

    const dnaCount = this.width < 600 ? 2 : 3;
    this.dna = Array.from({ length: dnaCount }, (_, index) => ({
      x: (this.width * (index + 1)) / (dnaCount + 1),
      y: random() * this.height * 0.6,
      height: Math.min(290, Math.max(180, this.height * 0.32)),
      phase: random() * Math.PI * 2,
      speed: 0.00004 + random() * 0.00003,
    }));
  }

  private draw(time: number): void {
    const context = this.context;
    if (!context) return;
    context.clearRect(0, 0, this.width, this.height);
    this.atoms.forEach((atom) => this.drawAtom(context, atom, time));
    this.dna.forEach((helix) => this.drawDna(context, helix, time));
  }

  private drawAtom(context: CanvasRenderingContext2D, atom: AtomMotif, time: number): void {
    const drift = this.reducedMotion ? 0 : Math.sin(time * atom.speed + atom.phase) * 7;
    const x = atom.x + drift;
    const y = atom.y + Math.cos(time * atom.speed + atom.phase) * (this.reducedMotion ? 0 : 5);
    const colors = ['rgba(8, 145, 178, 0.20)', 'rgba(16, 185, 129, 0.19)', 'rgba(99, 102, 241, 0.15)'];

    context.save();
    context.translate(x, y);
    for (let electron = 0; electron < atom.electrons; electron++) {
      const rotation = (Math.PI * electron) / atom.electrons + atom.phase;
      context.save();
      context.rotate(rotation);
      context.beginPath();
      context.ellipse(0, 0, atom.size * 1.75, atom.size * 0.68, 0, 0, Math.PI * 2);
      context.strokeStyle = colors[electron % colors.length]!;
      context.lineWidth = 1;
      context.stroke();

      const angle = time * atom.speed * 2.4 + (Math.PI * 2 * electron) / atom.electrons + atom.phase;
      context.beginPath();
      context.arc(Math.cos(angle) * atom.size * 1.75, Math.sin(angle) * atom.size * 0.68, 2.2, 0, Math.PI * 2);
      context.fillStyle = electron % 2 ? 'rgba(8, 145, 178, 0.36)' : 'rgba(99, 102, 241, 0.31)';
      context.fill();
      context.restore();
    }

    const nucleons = [
      [-3.5, -2.5, 'rgba(16, 185, 129, 0.33)'],
      [3.5, -2.5, 'rgba(8, 145, 178, 0.33)'],
      [-3.5, 3.5, 'rgba(8, 145, 178, 0.28)'],
      [3.5, 3.5, 'rgba(16, 185, 129, 0.28)'],
    ] as const;
    for (const [offsetX, offsetY, color] of nucleons) {
      context.beginPath();
      context.arc(offsetX, offsetY, 3.2, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();
    }
    context.restore();
  }

  private drawDna(context: CanvasRenderingContext2D, helix: DnaMotif, time: number): void {
    const verticalDrift = this.reducedMotion ? 0 : Math.sin(time * helix.speed + helix.phase) * 9;
    const top = ((helix.y + verticalDrift) % (this.height + helix.height)) - helix.height;
    const steps = 18;
    const amplitude = this.width < 600 ? 9 : 12;

    context.lineWidth = 1.2;
    context.strokeStyle = 'rgba(8, 145, 178, 0.19)';
    context.beginPath();
    for (let step = 0; step <= steps; step++) {
      const progress = step / steps;
      const y = top + progress * helix.height;
      const x = helix.x + Math.sin(progress * Math.PI * 4 + time * helix.speed * 5 + helix.phase) * amplitude;
      if (step === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();

    context.strokeStyle = 'rgba(16, 185, 129, 0.18)';
    context.beginPath();
    for (let step = 0; step <= steps; step++) {
      const progress = step / steps;
      const y = top + progress * helix.height;
      const x = helix.x - Math.sin(progress * Math.PI * 4 + time * helix.speed * 5 + helix.phase) * amplitude;
      if (step === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();

    for (let rung = 0; rung <= steps; rung += 2) {
      const progress = rung / steps;
      const angle = progress * Math.PI * 4 + time * helix.speed * 5 + helix.phase;
      const y = top + progress * helix.height;
      const displacement = Math.sin(angle) * amplitude;
      context.beginPath();
      context.moveTo(helix.x - displacement, y);
      context.lineTo(helix.x + displacement, y);
      context.strokeStyle = rung % 4 === 0 ? 'rgba(8, 145, 178, 0.16)' : 'rgba(16, 185, 129, 0.15)';
      context.stroke();
    }
  }

  private seededRandom(seed: number): () => number {
    let value = seed;
    return () => {
      value = (value * 16807) % 2147483647;
      return (value - 1) / 2147483646;
    };
  }
}
