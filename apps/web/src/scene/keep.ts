/** Remembers the last few things it made, and lets go of the one that was not asked for the longest. */
export class Keep<T> {
  private readonly made = new Map<string, T>();
  private readonly most: number;
  private readonly make: (key: string) => T;
  private readonly drop: (value: T) => void;

  constructor(most: number, make: (key: string) => T, drop: (value: T) => void = () => undefined) {
    this.most = most;
    this.make = make;
    this.drop = drop;
  }

  get(key: string): T {
    const value = this.made.get(key) ?? this.make(key);
    this.made.delete(key);
    this.made.set(key, value);
    if (this.made.size > this.most) {
      const [oldest] = this.made;
      if (oldest) {
        this.made.delete(oldest[0]);
        this.drop(oldest[1]);
      }
    }
    return value;
  }

  clear(): void {
    for (const value of this.made.values()) this.drop(value);
    this.made.clear();
  }
}
