// c++ -O3 -std=c++17 opening-book.cpp -o /tmp/sumire-book
// Output one TSV record per opening position. x = A1 is bit 0, H8 is bit 63.
#include <algorithm>
#include <array>
#include <cstdint>
#include <iostream>
#include <map>
#include <string>
#include <utility>
#include <vector>

using Bits = std::uint64_t;
constexpr Bits leftFile = 0x0101010101010101ULL;
constexpr Bits rightFile = leftFile << 7;
constexpr Bits corners = 0x8100000000000081ULL;
constexpr Bits edge = leftFile | rightFile | 0xffULL | (0xffULL << 56);
int count(Bits b) { return __builtin_popcountll(b); }
int first(Bits b) { return __builtin_ctzll(b); }

template<int d> Bits shift(Bits b) {
    if constexpr (d == 1 || d == 9 || d == -7) b &= ~rightFile;
    if constexpr (d == -1 || d == -9 || d == 7) b &= ~leftFile;
    if constexpr (d > 0) return b << d;
    else return b >> -d;
}
template<int d> Bits ray(Bits start, Bits enemy) {
    Bits span = shift<d>(start) & enemy;
    for (int i = 0; i < 5; ++i) span |= shift<d>(span) & enemy;
    return span;
}
template<int d> Bits destinations(Bits own, Bits enemy) { return shift<d>(ray<d>(own, enemy)); }
template<int d> Bits captures(Bits move, Bits own, Bits enemy) {
    Bits span = ray<d>(move, enemy);
    return (shift<d>(span) & own) ? span : 0;
}
struct Board { Bits own, enemy; };
Bits legal(Board b) {
    auto p = b.own, q = b.enemy;
    return ~(p | q) & (destinations<1>(p,q) | destinations<-1>(p,q) |
        destinations<8>(p,q) | destinations<-8>(p,q) | destinations<7>(p,q) |
        destinations<-7>(p,q) | destinations<9>(p,q) | destinations<-9>(p,q));
}
Board place(Board b, int sq) {
    Bits m = Bits{1} << sq, p = b.own, q = b.enemy;
    Bits f = captures<1>(m,p,q) | captures<-1>(m,p,q) | captures<8>(m,p,q) |
        captures<-8>(m,p,q) | captures<7>(m,p,q) | captures<-7>(m,p,q) |
        captures<9>(m,p,q) | captures<-9>(m,p,q);
    return {q ^ f, p | m | f};
}
Bits neighbors(Bits b) {
    Bits h = shift<1>(b) | shift<-1>(b);
    return h | shift<8>(b | h) | shift<-8>(b | h);
}
int shape(Bits own, Bits enemy, Bits empty) {
    int value = 140 * count(own & corners) + 7 * count(own & edge) -
        5 * count(neighbors(empty) & own);
    for (int corner : {0, 7, 56, 63}) {
        int dx = (corner % 8 == 0) ? 1 : -1, dy = (corner < 8) ? 8 : -8;
        Bits bit = Bits{1} << corner;
        if (bit & own) {
            for (int step : {dx, dy}) {
                for (int n = 1; n < 8 && ((Bits{1} << (corner + n * step)) & own); ++n) value += 13;
            }
        } else if (!(bit & enemy)) {
            value -= 47 * count(own & (Bits{1} << (corner + dx + dy)));
            value -= 18 * count(own & ((Bits{1} << (corner + dx)) | (Bits{1} << (corner + dy))));
        }
    }
    return value;
}

struct Entry { Bits own, enemy; int depth, value, bound, sq; };
std::array<Entry, 1 << 19> cache{};
int search(Board b, int depth, int alpha, int beta, int& bestSq) {
    Bits moves = legal(b);
    if (!moves) {
        Board reversed{b.enemy, b.own};
        if (legal(reversed)) {
            int ignored;
            return -search(reversed, depth, -beta, -alpha, ignored);
        }
        int margin = count(b.own) - count(b.enemy);
        return margin == 0 ? 0 : (margin > 0 ? 10000 : -10000) + margin;
    }
    if (depth == 0) {
        Bits empty = ~(b.own | b.enemy);
        int mobility = count(moves) - count(legal({b.enemy, b.own}));
        return 13 * mobility + shape(b.own, b.enemy, empty) - shape(b.enemy, b.own, empty)
            + 3 * (count(neighbors(b.enemy) & empty) - count(neighbors(b.own) & empty));
    }
    auto hash = b.own * 0x9e3779b97f4a7c15ULL + b.enemy * 0x94d049bb133111ebULL;
    Entry& entry = cache[hash >> 45];
    Bits preferred = 0;
    if (b.own == entry.own && b.enemy == entry.enemy) {
        preferred = moves & (Bits{1} << entry.sq);
        if (entry.depth == depth && (entry.bound == 0 ||
            (entry.bound > 0 && entry.value >= beta) || (entry.bound < 0 && entry.value <= alpha))) {
            bestSq = entry.sq;
            return entry.value;
        }
    }
    const int lower = alpha;
    int best = -20000;
    while (moves) {
        Bits next = preferred ? preferred : (moves & corners ? moves & corners : moves);
        int sq = first(next);
        preferred = 0;
        moves &= ~(Bits{1} << sq);
        int ignored;
        int value = -search(place(b, sq), depth - 1, -beta, -alpha, ignored);
        if (value > best) { best = value; bestSq = sq; }
        alpha = std::max(alpha, value);
        if (alpha >= beta) break;
    }
    entry = {b.own, b.enemy, depth, best, best <= lower ? -1 : best >= beta ? 1 : 0, bestSq};
    return best;
}

std::map<std::pair<Bits,Bits>, int> book;
void visit(Board b, int ply, bool cpuBlack) {
    if (ply >= 10) return;
    const bool blackTurn = ply % 2 == 0;
    if (blackTurn == cpuBlack) {
        const auto key = blackTurn ? std::make_pair(b.own, b.enemy) : std::make_pair(b.enemy, b.own);
        auto it = book.find(key);
        int sq = 0;
        if (it == book.end()) {
            for (int depth = 1; depth <= 9; ++depth) search(b, depth, -20000, 20000, sq);
            book.emplace(key, sq);
        } else sq = it->second;
        visit(place(b, sq), ply + 1, cpuBlack);
    } else {
        for (Bits moves = legal(b); moves; moves &= moves - 1)
            visit(place(b, first(moves)), ply + 1, cpuBlack);
    }
}
int main() {
    Board initial{(Bits{1} << 28) | (Bits{1} << 35), (Bits{1} << 27) | (Bits{1} << 36)};
    // D3 and its three color-preserving symmetries cover every legal first move.
    Board afterD3 = place(initial, 19);
    book[{initial.own, initial.enemy}] = 19;
    visit(afterD3, 1, true);
    visit(afterD3, 1, false);
    for (auto [key, move] : book) {
        auto [black, white] = key;
        for (int i = 0; i < 64; ++i) {
            Bits bit = Bits{1} << i;
            std::cout << ((black & bit) ? 'B' : (white & bit) ? 'W' : '.');
        }
        std::cout << '\t' << move << '\n';
    }
}
