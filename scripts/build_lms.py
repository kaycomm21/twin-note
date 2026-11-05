"""성장도표 LMS 표를 앱용 JSON(src/data/lms_kr2017.json)으로 만든다.

왜: 2017 소아청소년 성장도표(질병관리청·대한소아청소년과학회)는 3세 미만에 WHO Growth Standards(2006)를
그대로 도입했다. 그래서 0~35개월은 WHO 공식 LMS 표를 쓴다.
3세(36개월) 이상 한국 자료는 질병관리청 누리집에서 받은 '성장도표 데이터 테이블.xls'가 있을 때
--kr 옵션으로 합친다(없으면 WHO 값을 참고용으로 표시하도록 앱이 안내한다).

실행: python scripts/build_lms.py            (WHO 표를 내려받아 변환)
     python scripts/build_lms.py --dir 폴더   (이미 받은 xlsx 폴더 사용)
필요: pip install openpyxl
"""
import argparse, json, os, sys, tempfile, urllib.request
import openpyxl

B = "https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators"
FILES = {
    # 지표: [(파일명, URL 경로), ...]  — 키는 24개월 이상은 서서 잰 키(height) 표를 쓴다.
    "height": {
        "M": [("lhfa_boys_0-2.xlsx", "length-height-for-age/lhfa_boys_0-to-2-years_zscores.xlsx"),
              ("lhfa_boys_2-5.xlsx", "length-height-for-age/lhfa_boys_2-to-5-years_zscores.xlsx")],
        "F": [("lhfa_girls_0-2.xlsx", "length-height-for-age/lhfa_girls_0-to-2-years_zscores.xlsx"),
              ("lhfa_girls_2-5.xlsx", "length-height-for-age/lhfa_girls_2-to-5-years_zscores.xlsx")],
    },
    "weight": {
        "M": [("wfa_boys_0-5.xlsx", "weight-for-age/wfa_boys_0-to-5-years_zscores.xlsx")],
        "F": [("wfa_girls_0-5.xlsx", "weight-for-age/wfa_girls_0-to-5-years_zscores.xlsx")],
    },
    "head": {
        "M": [("hcfa_boys_0-5.xlsx", "head-circumference-for-age/hcfa-boys-0-5-zscores.xlsx")],
        "F": [("hcfa_girls_0-5.xlsx", "head-circumference-for-age/hcfa-girls-0-5-zscores.xlsx")],
    },
    "bmi": {
        "M": [("bmi_boys.xlsx", "body-mass-index-for-age/bmi_boys_2-to-5-years_zscores.xlsx")],
        "F": [("bmi_girls.xlsx", "body-mass-index-for-age/bmi_girls_2-to-5-years_zscores.xlsx")],
    },
}


def read_lms(path):
    ws = openpyxl.load_workbook(path, read_only=True, data_only=True).active
    rows = list(ws.iter_rows(values_only=True))
    head = [str(h).strip() for h in rows[0]]
    i = {k: head.index(k) for k in ("Month", "L", "M", "S")}
    out = {}
    for r in rows[1:]:
        if r[i["Month"]] is None:
            continue
        out[int(r[i["Month"]])] = [float(r[i["L"]]), float(r[i["M"]]), float(r[i["S"]])]
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", help="이미 받은 WHO xlsx 폴더")
    ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "src", "data", "lms_kr2017.json"))
    a = ap.parse_args()
    d = a.dir or tempfile.mkdtemp()
    data = {}
    for ind, bysex in FILES.items():
        data[ind] = {}
        for sex, parts in bysex.items():
            table = {}
            for fname, rel in parts:
                p = os.path.join(d, fname)
                if not os.path.exists(p):
                    urllib.request.urlretrieve(f"{B}/{rel}", p)
                part = read_lms(p)
                if ind == "height" and "2-5" in fname:
                    table.update(part)  # 24개월부터는 서서 잰 키 표가 우선
                else:
                    for m, v in part.items():
                        table.setdefault(m, v)
            data[ind][sex] = [[m, *table[m]] for m in sorted(table)]
    out = {
        "source": "2017 소아청소년 성장도표 — 3세 미만은 WHO Child Growth Standards(2006) 도입. LMS 원자료: WHO cdn.who.int z-score 표",
        "builtAt": __import__("datetime").date.today().isoformat(),
        "koreanFrom36m": False,
        "units": {"height": "cm", "weight": "kg", "head": "cm", "bmi": "kg/m2"},
        "rows": "[month, L, M, S]",
        "data": data,
    }
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    for ind in data:
        print(ind, {s: f"{v[0][0]}~{v[-1][0]}개월 {len(v)}행" for s, v in data[ind].items()})


if __name__ == "__main__":
    sys.exit(main())
