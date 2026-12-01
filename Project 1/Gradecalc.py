count = 0
total = 0

while True:
    try:
        grade = int(input("Enter Your Mark: "))
    except ValueError:
        print("Invalid input. Please enter a numeric mark.")
        continue

    if grade < 0 or grade > 100:
        print("Invalid mark. Please enter a value between 0 and 100.")
        continue

    if grade > 90:
        print("Grade S")
    elif grade > 80:
        print("Grade A")
    elif grade > 70:
        print("Grade B")
    elif grade > 60:
        print("Grade C")
    elif grade >= 50:
        print("Grade D")
    else:
        print("Grade F: Arrear")

    count += 1
    total += grade

    choice = input("Do you want to continue? (1 for yes, 0 for no): ").strip()
    while choice not in ("0", "1"):
        choice = input("Invalid choice. Enter 1 for yes, 0 for no: ").strip()
    if choice == "0":
        break

print("Total Marks :", total)
print("Average Marks :", total / count)
