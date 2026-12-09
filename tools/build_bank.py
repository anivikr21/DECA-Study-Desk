"""Extract the five user-supplied DECA papers into the local trainer's bank."""

import argparse
import json
import re
from pathlib import Path

import pdfplumber
from pypdf import PdfReader


ROOT = Path(__file__).resolve().parents[1]
PAPERS = (
    ('sample22', '2022 Sample', '62e04d48adf8c94afb66d6c4', 12),
    ('sample23', '2023 Sample', '64b1794fad5970013dfc0c27', 18),
    ('district25', '2024–25 District', '68e018479230a376c2296d07', 17),
    ('district26', '2026 District', '6a7019ec33e662d2b0b5a20e', 18),
    ('icdc26', '2026 ICDC', '6a7019e733e662d2b0b5a0fb', 18),
)
AREAS = {
    'BL': 'Business Law', 'CO': 'Communication Skills', 'CR': 'Customer Relations',
    'EC': 'Economics', 'EI': 'Emotional Intelligence', 'EN': 'Entrepreneurship',
    'FI': 'Financial Analysis', 'HR': 'Human Resources Management', 'KM': 'Knowledge Management',
    'MK': 'Marketing', 'NF': 'Information Management', 'OP': 'Operations',
    'PD': 'Professional Development', 'PJ': 'Project Management', 'QM': 'Quality Management',
    'RM': 'Risk Management', 'SM': 'Strategic Management',
}
QUESTION = re.compile(r'^\s*(\d{1,3})\. +(?=\S)', re.M)
ANSWER = re.compile(r'^\s*(\d{1,3})\.\s*([A-D])\s*$', re.M)
OPTION = re.compile(r'(?:^[ \t]*|[ \t]+)([A-D])\.[ \t]*', re.M)
SOURCE = re.compile(r'^\s*SOURCE:\s*([A-Z]{2}:\d{3})[ \t]+(.*?)(?=^\s*SOURCE:|\Z)', re.M | re.S)


def clean(text):
    return re.sub(r'\s+', ' ', text.replace('\u00ad', '')).strip()


def numbered(text, pattern):
    matches = list(pattern.finditer(text))
    for index, match in enumerate(matches):
        stop = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        yield match, text[match.end():stop]


def body_text(text):
    return '\n'.join(line.rstrip() for line in text.splitlines() if not re.match(
        r'\s*(?:Test\s+\d+\s+BUSINESS MANAGEMENT|2026 HS ICDC BUSINESS|Copyright\s*©)', line,
    ))


def extract(path, paper, first_key_page):
    questions, key = [], []
    with pdfplumber.open(path) as doc:
        for page_number in range(2, first_key_page):
            page = doc.pages[page_number - 1]
            body = body_text(page.extract_text())
            for match, block in numbered(body, QUESTION):
                choices = [choice for choice in OPTION.finditer(block)
                           if choice.start() == 0 or block[choice.start() - 1] == '\n'
                           or (paper == 'sample22' and choice[1] in 'CD')]
                labels = ''.join(choice[1] for choice in choices)
                number = int(match[1])
                assert labels in ('ABCD', 'ACBD'), (paper, number, labels, block)
                options = {}
                for index, choice in enumerate(choices):
                    stop = choices[index + 1].start() if index + 1 < len(choices) else len(block)
                    options[choice[1]] = clean(block[choice.end():stop])
                questions.append(dict(number=number, stem=clean(block[:choices[0].start()]),
                                      options=[options[c] for c in 'ABCD'], page=page_number))
        for page_number, page in enumerate(doc.pages[first_key_page - 1:], first_key_page):
            for match, block in numbered(body_text(page.extract_text()), ANSWER):
                source = SOURCE.search(block)
                assert source, (paper, match[1], block)
                key.append(dict(number=int(match[1]), answer='ABCD'.index(match[2]),
                                rationale=clean(block[:source.start()]), indicator=source[1],
                                skill=clean(source[2]), keyPage=page_number))

    reader = PdfReader(path)
    independent = [(int(match[1]), 'ABCD'.index(match[2]))
                   for page in reader.pages[first_key_page - 1:]
                   for match in ANSWER.finditer(body_text(page.extract_text()))]
    assert [row['number'] for row in questions] == list(range(1, 101)), (paper, 'questions')
    assert [row['number'] for row in key] == list(range(1, 101)), (paper, 'key')
    assert independent == [(row['number'], row['answer']) for row in key], (paper, 'independent key')
    rows = []
    for question, answer in zip(questions, key):
        assert all(question['options']) and question['stem'] and answer['rationale'], (paper, question)
        rows.append(question | answer | dict(paper=paper, id=f'{paper}-{question["number"]}',
                                             area=answer['indicator'][:2]))
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pdf_folder', type=Path)
    parser.add_argument('--raw', type=Path, help='Write unclassified JSON for a classification audit.')
    args = parser.parse_args()
    rows = []
    for paper, title, prefix, key_page in PAPERS:
        paths = list(args.pdf_folder.glob(f'{prefix}*.pdf'))
        assert len(paths) == 1, (paper, paths)
        rows.extend(extract(paths[0], paper, key_page))
        print(f'{title}: 100 questions and 100 independently matched answer letters', flush=True)
    assert set(row['area'] for row in rows) <= AREAS.keys(), {row['area'] for row in rows} - AREAS.keys()
    if args.raw:
        args.raw.write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding='utf-8')
        return
    from classify import classify
    classify(rows)
    payload = dict(papers={paper: title for paper, title, _, _ in PAPERS}, areas=AREAS, questions=rows)
    (ROOT / 'bank.js').write_text('window.DECA_BANK = ' + json.dumps(payload, ensure_ascii=False)
                                 + ';\n', encoding='utf-8')


if __name__ == '__main__':
    main()
