resource "aws_instance" "bastion" {
  lifecycle {
    
  }
  ami                         = var.ami_id
  instance_type               = var.instance_type
  iam_instance_profile        = aws_iam_instance_profile.ec2_instance_profile.name
  subnet_id                   = var.subnet_id
  vpc_security_group_ids      = var.vpc_security_group_ids
  associate_public_ip_address = true

  user_data_base64 = base64encode(<<EOT
#cloud-config

users:
- name: proxy
  home: /home/proxy
  shell: /sbin/nologin
  groups: users
  sudo: []  # Ensures the user doesn't have sudo privileges
  ssh_authorized_keys:
    - ${join("\n    - ", var.authorized_keys)}

runcmd:
  - '/usr/bin/chage -E -1 proxy'
  - 'dnf install -y aws-cli postgresql15'
EOT
  )


  ebs_block_device {
    device_name           = "/dev/xvda"
    volume_size           = var.volume_size
    delete_on_termination = true
    encrypted             = true
  }

  tags = merge({
    "Name" = "${var.environment}-${var.name}-ec2-bastion"
  }, var.additional_tags)
}

resource "aws_eip" "bastion_eip" {
  domain   = "vpc"
  instance = aws_instance.bastion.id
}

resource "aws_route53_record" "bastion_domain_record" {
  provider = aws.main
  
  zone_id = var.route53_zone_id
  name    = "${var.environment}-${var.name}-bastion.${var.route53_zone_name}"
  type    = "A"
  ttl     = 60
  records = [aws_eip.bastion_eip.public_ip]
}

resource "aws_iam_role" "ec2_role" {
  name = "ec2_role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ec2.amazonaws.com"
        }
      },
    ]
  })
}

data "aws_iam_policy_document" "policy" {
  statement {
    actions = [
      "s3:ListBucket",
      "s3:GetObject",
      "s3:PutObject"
    ]

    resources = ["*"]

    effect = "Allow"
  }
}

resource "aws_iam_policy" "ec2_policy" {
  name   = "ec2_policy"
  policy = data.aws_iam_policy_document.policy.json
}

resource "aws_iam_role_policy_attachment" "ssm_policy_attachment_managed" {
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
  role       = aws_iam_role.ec2_role.name
}

resource "aws_iam_role_policy_attachment" "ssm_policy_attachment_custom" {
  policy_arn = aws_iam_policy.ec2_policy.arn
  role       = aws_iam_role.ec2_role.name
}

resource "aws_iam_instance_profile" "ec2_instance_profile" {
  name = "ec2_instance_profile"
  role = aws_iam_role.ec2_role.name
}