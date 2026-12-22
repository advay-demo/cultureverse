import { Injectable } from "@nestjs/common";

const MAX_SAMPLES = 200;

function computeStats(samples: number[]) {
  if (samples.length === 0) {
    return { count: 0, avgMs: 0, p95Ms: 0 };
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, value) => acc + value, 0);
  const p95Index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return {
    count: sorted.length,
    avgMs: Number((sum / sorted.length).toFixed(2)),
    p95Ms: Number(sorted[p95Index].toFixed(2)),
  };
}

@Injectable()
export class MetricsService {
  private readonly searchLatencies: number[] = [];
  private readonly graphLatencies: number[] = [];
  private graphCacheHits = 0;
  private graphCacheMisses = 0;
  private startedAt = Date.now();

  recordSearchLatency(ms: number) {
    this.pushSample(this.searchLatencies, ms);
  }

  recordGraphLatency(ms: number, cacheHit: boolean) {
    this.pushSample(this.graphLatencies, ms);
    if (cacheHit) {
      this.graphCacheHits += 1;
    } else {
      this.graphCacheMisses += 1;
    }
  }

  snapshot() {
    const totalCache = this.graphCacheHits + this.graphCacheMisses;
    return {
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      search: computeStats(this.searchLatencies),
      graph: {
        ...computeStats(this.graphLatencies),
        cacheHits: this.graphCacheHits,
        cacheMisses: this.graphCacheMisses,
        cacheHitRatio: totalCache > 0 ? Number((this.graphCacheHits / totalCache).toFixed(3)) : 0,
      },
    };
  }

  private pushSample(target: number[], value: number) {
    target.push(value);
    if (target.length > MAX_SAMPLES) {
      target.shift();
    }
  }
}
