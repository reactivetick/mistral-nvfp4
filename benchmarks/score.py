"""Check only the reviewed synthetic samples identified below. Run in CT116."""
import hashlib
import json
import random
from pathlib import Path

def interval_cases():
    rng = random.Random(5070)
    yield from [[], [(1, 3), (3, 5)], [(2, 4), (1, 6)], [(1, 1), (2, 2)], [(4, 7), (4, 7)]]
    for _ in range(100):
        yield [tuple(sorted((rng.randint(-20, 20), rng.randint(-20, 20)))) for _ in range(rng.randrange(15))]

def sweep(intervals):
    result = []
    active = 0
    for x, delta in sorted([(a, -1) for a, b in intervals] + [(b, 1) for a, b in intervals]):
        if not active:
            lo = x
        active -= delta
        if not active:
            result.append((lo, x))
    return result

def score(filename, digest):
    raw = Path(filename).read_bytes()
    if not __debug__ or hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError("Only the reviewed samples may run with assertions enabled")
    rows = [json.loads(line) for line in raw.splitlines()]
    assert len(rows) == 28
    for i in range(4):
        run = rows[7*i:7*i+7]
        assert [r['j'] for r in run] == list(range(7))
        assert all(r['i'] == i and r['end'] != 'length' for r in run)
        assert all(r['ok'] for r in run if r['j'] != 3)
        fn = json.loads(run[6]['answer'])
        args = fn['arguments']
        if isinstance(args, str):
            args = json.loads(args)
        assert fn['name'] == 'lookup' and args == {'code': 'GRAPE-729'}
        source = run[3]['answer'].removeprefix('```python\n').removesuffix('```').strip()
        ns = {'__builtins__': dict(list=list, sorted=sorted, max=max, tuple=tuple)}
        exec(source, ns)
        cases = list(interval_cases())
        for case in cases:
            expected = sweep(case)
            assert list(map(tuple, ns['merge_intervals'](case))) == expected
        print(filename, i, run[0]['mode'], len(cases), 'cases passed', round(sum(r['wall'] for r in run), 3), 's',
              sum(r['tokens'] for r in run), 'tokens', run[4]['pp'], 's prefill')

score("initial.jsonl", "557249664a0bbe03e5f820b57b8f977a46dce7a2e7445ebc3165a2a74ae1b9c8")
score("single.jsonl", "71b3fe03d8cfdd179d191ef9e785b4654251309b3ca6c89e127ee40c6adfacb9")
