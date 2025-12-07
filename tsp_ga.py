import random
import math
import requests

R_EARTH = 6371.0

def haversine(a, b):
    lat1 = math.radians(a["lat"])
    lon1 = math.radians(a["lng"])
    lat2 = math.radians(b["lat"])
    lon2 = math.radians(b["lng"])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    c = 2 * math.atan2(math.sqrt(h), math.sqrt(1 - h))
    return R_EARTH * c

class GeneticTSP:
    def __init__(self, points, params):
        self.points = points
        self.n = len(points)
        self.pop_size = max(2, int(params.get("population", 100)))
        self.max_gens = int(params.get("generations", 500))
        self.crossover_rate = float(params.get("crossover", 0.8))
        self.mutation_rate = float(params.get("mutation", 0.02))
        self.selection = params.get("selection", "tournament")

        # Запрос матрицы дорожных расстояний
        self.dist_matrix = self.get_distance_matrix(points)

        self.population = [self._random_route() for _ in range(self.pop_size)]
        self.fitness = [self._dist(route) for route in self.population]

        self.best_index = min(range(self.pop_size), key=lambda i: self.fitness[i])
        self.best_dist = self.fitness[self.best_index]

        self.generation = 0
        self.done = False

    def get_distance_matrix(self, points):
        n = len(points)
        matrix = [[0]*n for _ in range(n)]
        for i in range(n):
            for j in range(i+1, n):
                d = haversine(points[i], points[j])
                matrix[i][j] = d
                matrix[j][i] = d
        return matrix

    def _random_route(self):
        route = list(range(self.n))
        random.shuffle(route)
        return route

    def _dist(self, route):
        s = 0
        for i in range(len(route)):
            s += self.dist_matrix[route[i]][route[(i+1) % len(route)]]
        return s

    def _tournament(self, k=3):
        best = None
        bestd = None
        for _ in range(k):
            i = random.randrange(self.pop_size)
            d = self.fitness[i]
            if best is None or d < bestd:
                best = self.population[i]
                bestd = d
        return best.copy()

    def _roulette(self):
        inv = [1 / (d + 1e-9) for d in self.fitness]
        s = sum(inv)
        pick = random.random() * s
        cur = 0
        for i, v in enumerate(inv):
            cur += v
            if cur >= pick:
                return self.population[i].copy()
        return self.population[-1].copy()

    def _select(self):
        if self.selection == "tournament":
            return self._tournament()
        return self._roulette()

    def _crossover(self, p1, p2):
        if random.random() > self.crossover_rate:
            return p1.copy()
        n = len(p1)
        c = [-1]*n
        i, j = sorted(random.sample(range(n), 2))
        c[i:j+1] = p1[i:j+1]
        idx = (j+1) % n
        for k in range(n):
            cur = p2[(j+1+k) % n]
            if cur not in c:
                c[idx] = cur
                idx = (idx+1) % n
        return c

    def _mutate(self, route):
        if random.random() < self.mutation_rate:
            a, b = random.sample(range(len(route)), 2)
            route[a], route[b] = route[b], route[a]

    def step(self):
        if self.done:
            return {"generation": self.generation, "distance": self.best_dist, "route": self.population[self.best_index], "done": True}

        new_pop, new_fit = [], []
        while len(new_pop) < self.pop_size:
            p1 = self._select()
            p2 = self._select()
            child = self._crossover(p1, p2)
            self._mutate(child)
            new_pop.append(child)
            new_fit.append(self._dist(child))

        self.population = new_pop
        self.fitness = new_fit

        best_i = min(range(self.pop_size), key=lambda i: self.fitness[i])
        if self.fitness[best_i] < self.best_dist:
            self.best_dist = self.fitness[best_i]
            self.best_index = best_i

        self.generation += 1
        if self.generation >= self.max_gens:
            self.done = True

        return {"generation": self.generation, "distance": self.best_dist, "route": self.population[self.best_index], "done": self.done}
