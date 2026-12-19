from pathlib import Path
import pandas as pd

# Dataset location
DATA_PATH = (
    Path(__file__).resolve().parents[1]
    / "data"
    / "GradeVision_AI_Synthetic_Dataset_15_Students.xlsx"
)

# Excel sheets required for ML
SHEETS = [
    "Students",
    "Subjects",
    "Attendance",
    "Marks",
    "Surveys",
    "EndSem"
]


# Load student data
def load_data():

    if not DATA_PATH.exists():
        raise FileNotFoundError("Excel dataset not found.")

    data = pd.read_excel(
        DATA_PATH,
        sheet_name=SHEETS,
        header=4,
        usecols=lambda col: not col.startswith("Unnamed")
    )

    return data


# Test dataset loading
if __name__ == "__main__":

    data = load_data()

    print("Dataset loaded successfully!\n")

    for sheet, records in data.items():
        print(f"{sheet}: {len(records)} records")